export const ANGLES = ["front", "rear", "dash"] as const;
export type Angle = (typeof ANGLES)[number];
/** Ids of stored photos. */
export type PhotoSet = Record<Angle, string>;

/** Fuel is counted in eighths of a tank: 0 = empty, 8 = full. */
export interface Reading {
  odometer: number;
  fuelEighths: number;
}

/** What the operator charges for a car. Money is in cents. */
export interface Pricing {
  dailyCents: number;
  milesPerDay: number;
  extraMileCents: number;
  fuelEighthCents: number;
  lateGraceMinutes: number;
  lateHourCents: number;
  holdCents: number;
}

/** A car as it is now: its latest photos, mileage and fuel are the starting point for the next trip. */
export interface Car extends Reading {
  id: number;
  name: string;
  plate: string;
  pricing: Pricing;
  photos: PhotoSet;
}

/** What the signed rental agreement allows the operator to charge. Money is in cents. */
export interface AgreementRules {
  includedMiles: number;
  extraMileCents: number;
  fuelEighthCents: number;
  lateGraceMinutes: number;
  lateHourCents: number;
}

/** Everything about the car and prices is copied when the trip starts, so later edits cannot change it. */
export interface Trip {
  id: number;
  carId: number;
  car: string;
  plate: string;
  renter: string;
  startedAt: string;
  dueAt: string;
  returnedAt: string | null;
  pickup: Reading;
  days: number;
  dailyCents: number;
  rules: AgreementRules;
  deposit: { holdCents: number; expiresAt: string };
  before: PhotoSet;
}

export type ChargeKind = "mileage" | "fuel" | "late" | "damage";

export interface Charge {
  id: string;
  kind: ChargeKind;
  label: string;
  detail: string;
  cents: number;
}
