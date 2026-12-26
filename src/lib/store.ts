// The database: one SQLite file, using the version built into Node.js.
import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { settle, tripTerms } from "./closeout";
import { dataDir, photoExists } from "./photos";
import { emptyReview, renterMessage, reviewSchema, summarize, type Review } from "./review";
import { FLEET, hoursFrom, seedPhotos } from "./seed";
import { ANGLES, type Car, type Charge, type PhotoSet, type Trip } from "./types";

export type CarInput = Omit<Car, "id">;
export interface TripInput {
  renter: string;
  startedAt: string;
  dueAt: string;
  odometer: number;
  fuelEighths: number;
}
/** Fixed when a return is closed, so it never changes afterwards. */
export interface Result {
  charges: Charge[];
  money: ReturnType<typeof settle>;
  message: string;
}
export interface TripRecord {
  trip: Trip;
  review: Review;
  closedAt: string | null;
  result: Result | null;
}
type Row = Record<string, string | number | null>;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS cars (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, plate TEXT NOT NULL,
    odometer INTEGER NOT NULL, fuel_eighths INTEGER NOT NULL,
    pricing TEXT NOT NULL, photos TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY, car_id INTEGER NOT NULL REFERENCES cars(id),
    details TEXT NOT NULL, review TEXT NOT NULL, closed_at TEXT, result TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_open_trip_per_car ON trips(car_id) WHERE closed_at IS NULL;`;

// Kept on globalThis so reloading code during development does not open the file again.
const shared = globalThis as { tripCloseoutDb?: DatabaseSync };

function db(): DatabaseSync {
  if (shared.tripCloseoutDb) return shared.tripCloseoutDb;
  mkdirSync(/* turbopackIgnore: true */ dataDir(), { recursive: true });
  const opened = new DatabaseSync(path.join(/* turbopackIgnore: true */ dataDir(), "fleet.db"));
  opened.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000; ${SCHEMA}`);
  shared.tripCloseoutDb = opened;
  if (opened.prepare("SELECT count(*) AS n FROM cars").get()!.n === 0) together(seed);
  return opened;
}

/** Runs several changes as one: either all of them are saved or none. */
function together<T>(work: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const value = work();
    db().exec("COMMIT");
    return value;
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}

function seed() {
  const now = Date.now();
  for (const { folder, trip, ...car } of FLEET) {
    const id = saveCar(null, { ...car, fuelEighths: 8, photos: seedPhotos(folder) });
    if (trip)
      startTrip(id, { renter: trip.renter, startedAt: hoursFrom(now, -trip.startedHoursAgo), dueAt: hoursFrom(now, trip.dueInHours), odometer: car.odometer, fuelEighths: 8 });
  }
}

const toCar = (r: Row): Car => ({
  id: Number(r.id), name: String(r.name), plate: String(r.plate), odometer: Number(r.odometer), fuelEighths: Number(r.fuel_eighths),
  pricing: JSON.parse(String(r.pricing)), photos: JSON.parse(String(r.photos)),
});
function toRecord(r: Row): TripRecord {
  const review: Review = JSON.parse(String(r.review));
  const trip: Trip = { ...JSON.parse(String(r.details)), id: Number(r.id), carId: Number(r.car_id), returnedAt: review.returnedAt };
  return { trip, review, closedAt: r.closed_at as string | null, result: r.result ? JSON.parse(String(r.result)) : null };
}

export const listCars = () => (db().prepare("SELECT * FROM cars ORDER BY id").all() as Row[]).map(toCar);
export function getCar(id: number): Car | null {
  const row = db().prepare("SELECT * FROM cars WHERE id = ?").get(id) as Row | undefined;
  return row ? toCar(row) : null;
}
export const listOpenTrips = () => (db().prepare("SELECT * FROM trips WHERE closed_at IS NULL").all() as Row[]).map(toRecord);
export const tripsForCar = (carId: number) =>
  (db().prepare("SELECT * FROM trips WHERE car_id = ? ORDER BY id DESC").all(carId) as Row[]).map(toRecord);
export function getTrip(id: number): TripRecord | null {
  const row = db().prepare("SELECT * FROM trips WHERE id = ?").get(id) as Row | undefined;
  return row ? toRecord(row) : null;
}

export function saveCar(id: number | null, car: CarInput): number {
  const values = [car.name, car.plate, car.odometer, car.fuelEighths, JSON.stringify(car.pricing), JSON.stringify(car.photos)];
  if (id === null)
    return Number(db().prepare("INSERT INTO cars (name, plate, odometer, fuel_eighths, pricing, photos) VALUES (?, ?, ?, ?, ?, ?)").run(...values).lastInsertRowid);
  db().prepare("UPDATE cars SET name = ?, plate = ?, odometer = ?, fuel_eighths = ?, pricing = ?, photos = ? WHERE id = ?").run(...values, id);
  return id;
}

/** Copies the car's photos, mileage and prices as they are now into a new trip. */
export function startTrip(carId: number, input: TripInput): number {
  const car = getCar(carId);
  if (!car) throw new Error("Car not found.");
  const details: Omit<Trip, "id" | "carId" | "returnedAt"> = {
    car: car.name, plate: car.plate, renter: input.renter, startedAt: input.startedAt, dueAt: input.dueAt,
    pickup: { odometer: input.odometer, fuelEighths: input.fuelEighths },
    ...tripTerms(car.pricing, input.startedAt, input.dueAt),
    before: car.photos,
  };
  // Trip numbers start at 1042.
  const next = Number((db().prepare("SELECT coalesce(max(id), 1041) + 1 AS id FROM trips").get() as Row).id);
  db().prepare("INSERT INTO trips (id, car_id, details, review) VALUES (?, ?, ?, ?)").run(next, carId, JSON.stringify(details), JSON.stringify(emptyReview));
  return next;
}

/** Does nothing once the return is closed. */
export const saveReview = (id: number, review: Review) =>
  void db().prepare("UPDATE trips SET review = ? WHERE id = ? AND closed_at IS NULL").run(JSON.stringify(reviewSchema.parse(review)), id);

/** Fixes the charges, and makes the return photos, mileage and fuel the car's new starting point. */
export function closeTrip(id: number, now = new Date()): string | null {
  return together(() => {
    const record = getTrip(id);
    if (!record) return "Trip not found.";
    if (record.closedAt) return null;
    const { trip, review } = record;
    if (!trip.returnedAt) return "Mark the car as back first.";
    const { charges, reading, todo } = summarize(trip, review);
    if (todo.length > 0 || !reading) return todo[0] ?? "This return is not finished.";
    if (!ANGLES.every((a) => photoExists(review.photos[a] ?? ""))) return "A return photo is missing. Add it again.";

    const result: Result = { charges, money: settle(trip, charges, now), message: renterMessage(trip, charges, now) };
    db().prepare("UPDATE trips SET closed_at = ?, result = ? WHERE id = ?").run(now.toISOString(), JSON.stringify(result), id);
    db().prepare("UPDATE cars SET odometer = ?, fuel_eighths = ?, photos = ? WHERE id = ?")
      .run(reading.odometer, reading.fuelEighths, JSON.stringify(review.photos as PhotoSet), trip.carId);
    return null;
  });
}
