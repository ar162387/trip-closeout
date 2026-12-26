// The fleet the app starts with on first run. Everything here can be edited in the app.
import "server-only";
import path from "node:path";
import { copyPhoto } from "./photos";
import type { Pricing } from "./types";

const HOUR = 3_600_000;
const standard: Pricing = { dailyCents: 5500, milesPerDay: 60, extraMileCents: 35, fuelEighthCents: 800, lateGraceMinutes: 30, lateHourCents: 1500, holdCents: 50000 };

/** Trip times are set from the moment of first run, so the deposit deadlines are real. */
export const FLEET: { folder: string; name: string; plate: string; odometer: number; pricing: Pricing; trip?: { renter: string; startedHoursAgo: number; dueInHours: number } }[] = [
  {
    folder: "corolla", name: "Toyota Corolla, silver", plate: "SLV 204", odometer: 42100, pricing: standard,
    trip: { renter: "Jordan P.", startedHoursAgo: 158.5, dueInHours: 1 },
  },
  {
    folder: "tucson", name: "Hyundai Tucson, white", plate: "TUC 318", odometer: 31560,
    pricing: { ...standard, dailyCents: 6000, milesPerDay: 120, extraMileCents: 40, holdCents: 30000 },
    trip: { renter: "Sam R.", startedHoursAgo: 70, dueInHours: 2 },
  },
  {
    folder: "compass", name: "Jeep Compass, blue", plate: "JCP 551", odometer: 58230,
    pricing: { ...standard, dailyCents: 6500, milesPerDay: 100, extraMileCents: 45, lateHourCents: 2000 },
    trip: { renter: "Alex M.", startedHoursAgo: 243, dueInHours: -3 },
  },
  {
    folder: "wrx", name: "Subaru WRX, orange", plate: "WRX 772", odometer: 12480,
    pricing: { ...standard, dailyCents: 7500, milesPerDay: 100, extraMileCents: 50, fuelEighthCents: 1000 },
  },
];

export const seedPhotos = (folder: string) => {
  const copy = (name: string) => copyPhoto(path.join(/* turbopackIgnore: true */ process.cwd(), "assets/fleet", folder, `${name}.jpg`));
  return { front: copy("front"), rear: copy("rear"), dash: copy("dash") };
};
export const hoursFrom = (now: number, hours: number) => new Date(now + hours * HOUR).toISOString();
