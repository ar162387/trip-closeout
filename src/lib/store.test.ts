import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { emptyReview, type Review } from "./review";

vi.mock("server-only", () => ({}));
const dir = mkdtempSync(path.join(tmpdir(), "trip-closeout-test-"));
process.env.DATA_DIR = dir;
const store = await import("./store");
const { seedPhotos } = await import("./seed");
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const trip = (odometer: number, fuelEighths = 8) => ({ renter: "Test", startedAt: "2027-01-01T10:00:00.000Z", dueAt: "2027-01-02T10:00:00.000Z", odometer, fuelEighths });

describe("the car database", () => {
  it("starts with four cars, three of them on a trip", () => {
    expect(store.listCars()).toHaveLength(4);
    expect(store.listOpenTrips().map((t) => t.trip.id)).toEqual([1042, 1043, 1044]);
  });
  it("does not let one car be on two trips", () => {
    const [busy] = store.listOpenTrips();
    expect(() => store.startTrip(busy.trip.carId, trip(99999))).toThrow(/UNIQUE/);
  });
  it("keeps a trip's prices when the car's prices change later", () => {
    const { trip: open } = store.getTrip(1043)!;
    const car = store.getCar(open.carId)!;
    store.saveCar(car.id, { ...car, pricing: { ...car.pricing, extraMileCents: 9900 } });
    expect(store.getTrip(1043)!.trip.rules.extraMileCents).toBe(open.rules.extraMileCents);
  });

  it("makes the return the starting point for the next trip", () => {
    const car = store.listCars()[3];
    const id = store.startTrip(car.id, trip(car.odometer));
    expect(store.closeTrip(id)).toBe("Mark the car as back first.");

    const back: Review = { ...emptyReview, returnedAt: "2027-01-02T09:00:00.000Z" };
    store.saveReview(id, back);
    expect(store.closeTrip(id)).toMatch(/Add the front/);
    expect(store.getCar(car.id)).toEqual(car);

    const photos = seedPhotos("wrx");
    store.saveReview(id, { ...back, photos, sawDamage: false, odometer: String(car.odometer + 150), fuelEighths: 6 });
    expect(store.closeTrip(id)).toBeNull();
    expect(store.getCar(car.id)).toMatchObject({ odometer: car.odometer + 150, fuelEighths: 6, photos });
    // 50 extra miles at $0.50 and 2/8 of fuel at $10.
    expect(store.getTrip(id)!.result!.money.totalCents).toBe(4500);

    // A closed return cannot be changed, and the next trip compares with the new photos.
    store.saveReview(id, emptyReview);
    expect(store.getTrip(id)!.review.photos).toEqual(photos);
    const next = store.startTrip(car.id, trip(car.odometer + 150));
    expect(store.getTrip(next)!.trip.before).toEqual(photos);
  });
});
