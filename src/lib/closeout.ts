// All money and deadline maths lives here. No AI is involved, so the same trip
// always gives the same total.
import type { AgreementRules, Charge, Pricing, Reading, Trip } from "./types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Stripe releases an uncaptured hold after 7 days. */
const HOLD_DAYS = 7;

export const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

const miles = (n: number) => n.toLocaleString("en-US");

/** Turns a car's pricing into the terms of one trip. Each started day counts as a day. */
export function tripTerms(pricing: Pricing, startedAt: string, dueAt: string) {
  const start = Date.parse(startedAt);
  const days = Math.max(1, Math.ceil((Date.parse(dueAt) - start) / DAY));
  const { extraMileCents, fuelEighthCents, lateGraceMinutes, lateHourCents } = pricing;
  const rules: AgreementRules = { includedMiles: pricing.milesPerDay * days, extraMileCents, fuelEighthCents, lateGraceMinutes, lateHourCents };
  return {
    days,
    dailyCents: pricing.dailyCents,
    rules,
    deposit: { holdCents: pricing.holdCents, expiresAt: new Date(start + HOLD_DAYS * DAY).toISOString() },
  };
}

/** Returns a problem to show the operator, or null when the reading is usable. */
export function readingProblem(trip: Trip, back: Reading): string | null {
  if (!Number.isInteger(back.odometer) || back.odometer < 0) return "Enter the mileage as a whole number.";
  if (back.odometer < trip.pickup.odometer)
    return `Return mileage is lower than at pickup (${miles(trip.pickup.odometer)}). Check the photo.`;
  if (!Number.isInteger(back.fuelEighths) || back.fuelEighths < 0 || back.fuelEighths > 8)
    return "Fuel must be between empty and full.";
  return null;
}

/** Charges that follow directly from the agreement. Damage is priced by the operator. */
export function ruleCharges(trip: Trip, back: Reading): Charge[] {
  const problem = readingProblem(trip, back);
  if (problem) throw new Error(problem);

  const { rules, pickup } = trip;
  const charges: Charge[] = [];

  const driven = back.odometer - pickup.odometer;
  const extra = Math.max(0, driven - rules.includedMiles);
  if (extra > 0)
    charges.push({
      id: "mileage",
      kind: "mileage",
      label: "Extra miles",
      detail: `${miles(driven)} driven, ${miles(rules.includedMiles)} included: ${miles(extra)} extra at ${formatMoney(rules.extraMileCents)}`,
      cents: extra * rules.extraMileCents,
    });

  const missing = Math.max(0, pickup.fuelEighths - back.fuelEighths);
  if (missing > 0)
    charges.push({
      id: "fuel",
      kind: "fuel",
      label: "Missing fuel",
      detail: `Left at ${pickup.fuelEighths}/8, back at ${back.fuelEighths}/8: ${missing}/8 at ${formatMoney(rules.fuelEighthCents)} per eighth`,
      cents: missing * rules.fuelEighthCents,
    });

  const lateMinutes = Math.floor((Date.parse(trip.returnedAt ?? trip.dueAt) - Date.parse(trip.dueAt)) / MINUTE);
  const billable = lateMinutes - rules.lateGraceMinutes;
  if (billable > 0) {
    const hours = Math.ceil(billable / 60);
    charges.push({
      id: "late",
      kind: "late",
      label: "Late return",
      detail: `${lateMinutes} minutes late, first ${rules.lateGraceMinutes} free: ${hours} started ${hours === 1 ? "hour" : "hours"} at ${formatMoney(rules.lateHourCents)}`,
      cents: hours * rules.lateHourCents,
    });
  }
  return charges;
}

export type HoldState = "safe" | "urgent" | "expired";

export function holdStatus(trip: Trip, now: Date): { state: HoldState; msLeft: number; left: string; text: string } {
  const msLeft = Date.parse(trip.deposit.expiresAt) - now.getTime();
  if (msLeft <= 0) return { state: "expired", msLeft: 0, left: "", text: "Hold expired" };
  const hours = Math.floor(msLeft / HOUR);
  const left =
    hours >= 48 ? `${Math.floor(hours / 24)} days` : hours >= 1 ? `${hours} ${hours === 1 ? "hour" : "hours"}` : `${Math.max(1, Math.floor(msLeft / MINUTE))} min`;
  return { state: msLeft <= 24 * HOUR ? "urgent" : "safe", msLeft, left, text: `Hold ends in ${left}` };
}

/** Splits the total between the deposit hold and a separate payment request. */
export function settle(trip: Trip, charges: Charge[], now: Date) {
  const totalCents = charges.reduce((sum, c) => sum + c.cents, 0);
  const available = holdStatus(trip, now).state === "expired" ? 0 : trip.deposit.holdCents;
  const fromDepositCents = Math.min(totalCents, available);
  return {
    totalCents,
    fromDepositCents,
    releasedCents: available - fromDepositCents,
    toInvoiceCents: totalCents - fromDepositCents,
  };
}
