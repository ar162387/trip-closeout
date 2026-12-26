export const ANGLES = ["front", "rear", "dash"] as const;
export type Angle = (typeof ANGLES)[number];

/** Fuel is counted in eighths of a tank: 0 = empty, 8 = full. */
export interface Reading {
  odometer: number;
  fuelEighths: number;
}

/** What the signed rental agreement allows the operator to charge. Money is in cents. */
export interface AgreementRules {
  includedMiles: number;
  extraMileCents: number;
  fuelEighthCents: number;
  lateGraceMinutes: number;
  lateHourCents: number;
}

export interface Trip {
  id: string;
  renter: string;
  car: string;
  startedAt: string;
  dueAt: string;
  returnedAt: string;
  pickup: Reading;
  rules: AgreementRules;
  deposit: { holdCents: number; placedAt: string; expiresAt: string };
  photos: { before: Record<Angle, string>; after: Record<Angle, string> };
}

export type ChargeKind = "mileage" | "fuel" | "late" | "damage";

export interface Charge {
  id: string;
  kind: ChargeKind;
  label: string;
  detail: string;
  cents: number;
}
