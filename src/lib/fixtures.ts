// Fixed trips used by the tests only.
import type { AiResult, Look } from "./analysis";
import type { Trip } from "./types";

export const NOW = new Date("2027-01-08T10:00:00-05:00");
export const photos = {
  front: "11111111-1111-4111-8111-111111111111",
  rear: "22222222-2222-4222-8222-222222222222",
  dash: "33333333-3333-4333-8333-333333333333",
};
const rules = { includedMiles: 400, extraMileCents: 35, fuelEighthCents: 800, lateGraceMinutes: 30, lateHourCents: 1500 };
const base = { carId: 1, car: "Toyota Camry", plate: "TEST 1", days: 6, dailyCents: 5500, rules, before: photos };

export const damaged: Trip = {
  ...base, id: 1042, renter: "Jordan P.",
  startedAt: "2027-01-01T19:00:00-05:00", dueAt: "2027-01-08T10:00:00-05:00", returnedAt: "2027-01-08T09:20:00-05:00",
  pickup: { odometer: 42100, fuelEighths: 8 }, deposit: { holdCents: 50000, expiresAt: "2027-01-08T19:00:00-05:00" },
};
export const clean: Trip = {
  ...base, id: 1043, renter: "Sam R.",
  startedAt: "2027-01-05T09:00:00-05:00", dueAt: "2027-01-08T09:00:00-05:00", returnedAt: "2027-01-08T09:10:00-05:00",
  pickup: { odometer: 31560, fuelEighths: 8 }, deposit: { holdCents: 30000, expiresAt: "2027-01-12T08:00:00-05:00" },
};
export const expired: Trip = { ...damaged, id: 1044, renter: "Alex M.", deposit: { holdCents: 50000, expiresAt: "2027-01-04T10:00:00-05:00" } };

export const look: AiResult<Look> = {
  model: "test", ranAt: NOW.toISOString(),
  data: {
    sameCar: true, alreadyThere: [],
    findings: [{ photo: "rear", part: "rear bumper", description: "A long scratch.", confidence: "high", box: { x: 0.5, y: 0.6, width: 0.15, height: 0.08 } }],
  },
};
