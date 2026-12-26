// Made-up trips. The clock is fixed so the deposit countdown is the same every time you open the demo.
import type { Angle, Trip } from "./types";

export const DEMO_NOW = new Date("2027-01-08T10:00:00-05:00");
export const TIME_ZONE = "America/New_York";

const rules = { includedMiles: 400, extraMileCents: 35, fuelEighthCents: 800, lateGraceMinutes: 30, lateHourCents: 1500 };

const photos = (trip: string): Trip["photos"] => {
  const set = (when: string): Record<Angle, string> => ({
    front: `/photos/${trip}/${when}-front.jpg`,
    rear: `/photos/${trip}/${when}-rear.jpg`,
    dash: `/photos/${trip}/${when}-dash.jpg`,
  });
  return { before: set("before"), after: set("after") };
};

export const TRIPS: Trip[] = [
  {
    id: "T-1042",
    renter: "Jordan P.",
    car: "Toyota Camry (Camry 1)",
    startedAt: "2027-01-02T10:00:00-05:00",
    dueAt: "2027-01-08T10:00:00-05:00",
    returnedAt: "2027-01-08T09:20:00-05:00",
    pickup: { odometer: 42100, fuelEighths: 8 },
    rules,
    deposit: { holdCents: 50000, placedAt: "2027-01-01T19:00:00-05:00", expiresAt: "2027-01-08T19:00:00-05:00" },
    photos: photos("T-1042"),
  },
  {
    id: "T-1045",
    renter: "Sam R.",
    car: "Toyota Camry (Camry 2)",
    startedAt: "2027-01-05T09:00:00-05:00",
    dueAt: "2027-01-08T09:00:00-05:00",
    returnedAt: "2027-01-08T09:10:00-05:00",
    pickup: { odometer: 31560, fuelEighths: 8 },
    rules,
    deposit: { holdCents: 30000, placedAt: "2027-01-05T08:00:00-05:00", expiresAt: "2027-01-12T08:00:00-05:00" },
    photos: photos("T-1045"),
  },
  {
    id: "T-1031",
    renter: "Alex M.",
    car: "Toyota Camry (Camry 3)",
    startedAt: "2026-12-28T12:00:00-05:00",
    dueAt: "2027-01-07T12:00:00-05:00",
    returnedAt: "2027-01-07T15:10:00-05:00",
    pickup: { odometer: 58230, fuelEighths: 8 },
    rules: { ...rules, includedMiles: 1000 },
    deposit: { holdCents: 50000, placedAt: "2026-12-28T10:00:00-05:00", expiresAt: "2027-01-04T10:00:00-05:00" },
    photos: photos("T-1031"),
  },
];

export const getTrip = (id: string) => TRIPS.find((t) => t.id === id);
