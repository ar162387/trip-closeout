// Turns the operator's decisions into charges, open questions and the renter message.
import type { AnalysisResult } from "./analysis";
import { formatMoney, holdStatus, readingProblem, ruleCharges, settle } from "./closeout";
import type { Angle, Charge, Reading, Trip } from "./types";

export interface Decision {
  status: "charge" | "skip";
  amount: string;
}
export interface Review {
  result?: AnalysisResult;
  uploads: Partial<Record<Angle, string>>;
  odometer: string;
  fuelEighths: number | null;
  decisions: Record<number, Decision>;
  extraDamage: { label: string; amount: string } | null;
  removed: string[];
  closed: boolean;
}

export const emptyReview: Review = {
  uploads: {}, odometer: "", fuelEighths: null, decisions: {}, extraDamage: null, removed: [], closed: false,
};

/** "180" or "$1,180.50" to cents. Null when it is not a positive amount. */
export function parseAmount(text: string): number | null {
  const clean = text.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(Number(clean) * 100);
  return cents > 0 ? cents : null;
}

export function summarize(trip: Trip, review: Review) {
  const todo: string[] = [];
  const charges: Charge[] = [];
  let suggested: Charge[] = [];

  const reading: Reading | null =
    review.odometer.trim() !== "" && review.fuelEighths !== null
      ? { odometer: Number(review.odometer), fuelEighths: review.fuelEighths }
      : null;
  const problem = reading ? readingProblem(trip, reading) : "Enter the return mileage and fuel.";
  if (problem) todo.push(problem);
  else suggested = ruleCharges(trip, reading!);
  charges.push(...suggested.filter((c) => !review.removed.includes(c.id)));

  review.result?.analysis.findings.forEach((finding, i) => {
    const decision = review.decisions[i];
    if (!decision) return void todo.push(`Decide on the ${finding.part}.`);
    if (decision.status === "skip") return;
    const cents = parseAmount(decision.amount);
    if (cents === null) return void todo.push(`Enter a repair cost for the ${finding.part}.`);
    charges.push({ id: `damage-${i}`, kind: "damage", label: `Damage: ${finding.part}`, detail: finding.description, cents });
  });

  if (review.extraDamage) {
    const cents = parseAmount(review.extraDamage.amount);
    const label = review.extraDamage.label.trim();
    if (!label || cents === null) todo.push("Describe the damage you added and enter its cost, or remove it.");
    else charges.push({ id: "damage-extra", kind: "damage", label: `Damage: ${label}`, detail: "Noted by the operator at return.", cents });
  }
  return { reading, suggested, charges, todo };
}

export function renterMessage(trip: Trip, charges: Charge[], now: Date): string {
  const name = trip.renter.split(" ")[0];
  const s = settle(trip, charges, now);
  const expired = holdStatus(trip, now).state === "expired";
  const lines = [`Hi ${name},`, "", `Thanks for renting the ${trip.car.replace(/ \(.*\)$/, "")}. We have finished checking the car after your trip (${trip.id}).`, ""];

  if (charges.length === 0) {
    lines.push("Everything looks good and there is nothing extra to pay.");
    if (!expired) lines.push(`We are releasing your ${formatMoney(s.releasedCents)} deposit hold. Your bank may take a few days to show it.`);
  } else {
    lines.push("These are the extra charges under your rental agreement:", "");
    charges.forEach((c) => lines.push(`- ${c.label}: ${formatMoney(c.cents)}`, `  ${c.detail}`));
    lines.push("", `Total: ${formatMoney(s.totalCents)}`, "");
    if (s.fromDepositCents > 0) lines.push(`We will take ${formatMoney(s.fromDepositCents)} from your deposit hold${s.releasedCents > 0 ? ` and release the other ${formatMoney(s.releasedCents)}` : ""}.`);
    if (s.toInvoiceCents > 0) lines.push(`We will send you a payment link for ${s.fromDepositCents > 0 ? "the remaining " : ""}${formatMoney(s.toInvoiceCents)}.`);
    lines.push("The photos from pickup and return are attached. If something looks wrong, please reply and we will look at it together.");
  }
  lines.push("", "Thank you");
  return lines.join("\n");
}
