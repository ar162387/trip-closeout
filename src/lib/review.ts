// Turns the operator's decisions into charges, open questions and the renter message.
import { z } from "zod";
import { dashSchema, lookSchema } from "./analysis";
import { formatMoney, holdStatus, readingProblem, ruleCharges, settle } from "./closeout";
import { ANGLES, type Charge, type Reading, type Trip } from "./types";

/** Everything the operator has filled in for one return. Saved as they go. */
export const reviewSchema = z.object({
  returnedAt: z.iso.datetime().nullable(),
  photos: z.partialRecord(z.enum(ANGLES), z.uuid()),
  sawDamage: z.boolean().nullable(),
  /** Damage the operator saw. isNew is set after comparing with the pickup photo. */
  ownDamage: z.array(z.object({ photo: z.enum(["front", "rear"]), label: z.string().max(80), isNew: z.boolean().nullable(), amount: z.string().max(12) })).max(20),
  odometer: z.string().max(7),
  fuelEighths: z.number().int().min(0).max(8).nullable(),
  dash: z.object({ data: dashSchema, model: z.string(), ranAt: z.string() }).optional(),
  look: z.object({ data: lookSchema, model: z.string(), ranAt: z.string() }).optional(),
  /** "listed" means the operator already wrote it down, so it must not be charged twice. */
  decisions: z.record(z.string(), z.object({ status: z.enum(["charge", "skip", "listed"]), amount: z.string().max(12) })),
  removed: z.array(z.string()).max(10),
});
export type Review = z.infer<typeof reviewSchema>;
export type OwnDamage = Review["ownDamage"][number];
export type Decision = Review["decisions"][string];

export const newDamage: OwnDamage = { photo: "rear", label: "", isNew: null, amount: "" };
export const emptyReview: Review = {
  returnedAt: null, photos: {}, sawDamage: null, ownDamage: [], odometer: "", fuelEighths: null, decisions: {}, removed: [],
};

/** "180" or "$1,180.50" to cents. Null when it is not an amount. */
export function parseMoney(text: string): number | null {
  const clean = text.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
/** The same, but zero does not count. */
export const parseAmount = (text: string): number | null => parseMoney(text) || null;

export function summarize(trip: Trip, review: Review) {
  const todo: string[] = [];
  const damage: Charge[] = [];
  let suggested: Charge[] = [];

  const missing = ANGLES.filter((a) => !review.photos[a]).map((a) => (a === "dash" ? "dashboard" : a));
  if (missing.length > 0) todo.push(`Add the ${missing.join(", ")} return photo${missing.length > 1 ? "s" : ""}.`);
  if (review.look?.data.sameCar === false) todo.push("The return photos look like a different car. Replace them.");
  if (review.sawDamage === null) todo.push(review.look ? "Say whether you saw any other damage." : "Say whether you saw any damage.");
  if (review.sawDamage) {
    if (review.ownDamage.length === 0) todo.push("Add the damage you saw.");
    review.ownDamage.forEach((d, i) => {
      const label = d.label.trim();
      const name = label || `damage ${i + 1}`;
      if (!label) todo.push(`Describe damage ${i + 1}.`);
      if (d.isNew === null) return void todo.push(`Compare the photos and say if ${name} is new.`);
      if (!d.isNew) return;
      const cents = parseAmount(d.amount);
      if (cents === null) return void todo.push(`Enter a repair cost for ${name}.`);
      if (label) damage.push({ id: `own-${i}`, kind: "damage", label: `Damage: ${label}`, detail: "Seen at return and not in the pickup photo.", cents });
    });
  }

  review.look?.data.findings.forEach((finding, i) => {
    const decision = review.decisions[i];
    if (!decision) return void todo.push(`Decide on Claude's finding: ${finding.part}.`);
    if (decision.status !== "charge") return;
    const cents = parseAmount(decision.amount);
    if (cents === null) return void todo.push(`Enter a repair cost for the ${finding.part}.`);
    damage.push({ id: `ai-${i}`, kind: "damage", label: `Damage: ${finding.part}`, detail: finding.description, cents });
  });

  const reading: Reading | null =
    review.odometer.trim() !== "" && review.fuelEighths !== null
      ? { odometer: Number(review.odometer), fuelEighths: review.fuelEighths }
      : null;
  const problem = reading ? readingProblem(trip, reading) : "Enter the return mileage and fuel.";
  if (problem) todo.push(problem);
  else suggested = ruleCharges(trip, reading!);

  const charges = [...suggested.filter((c) => !review.removed.includes(c.id)), ...damage];
  return { suggested, damage, charges, reading, todo };
}

export function renterMessage(trip: Trip, charges: Charge[], now: Date): string {
  const name = trip.renter.split(" ")[0];
  const s = settle(trip, charges, now);
  const expired = holdStatus(trip, now).state === "expired";
  const lines = [`Hi ${name},`, "", `Thanks for renting the ${trip.car}. We have finished checking the car after your trip (T-${trip.id}).`, ""];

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
