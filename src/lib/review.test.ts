import { describe, expect, it } from "vitest";
import { savedResults } from "@/data/saved";
import { analysisSchema } from "./analysis";
import { emptyReview, parseAmount, renterMessage, summarize, type Review } from "./review";
import { DEMO_NOW, TRIPS, getTrip } from "./trips";

const trip = getTrip("T-1042")!;
const result = savedResults["T-1042"];
const base: Review = { ...emptyReview, result, odometer: "42620", fuelEighths: 6 };

describe("summarize", () => {
  it("will not finish until the operator decides on damage", () => {
    expect(summarize(trip, base).todo).toHaveLength(1);
    expect(summarize(trip, { ...base, decisions: { 0: { status: "charge", amount: "" } } }).todo[0]).toMatch(/repair cost/);
  });
  it("adds approved damage to the rule charges", () => {
    const s = summarize(trip, { ...base, decisions: { 0: { status: "charge", amount: "180" } } });
    expect(s.todo).toEqual([]);
    expect(s.charges.reduce((n, c) => n + c.cents, 0)).toBe(23800);
  });
  it("leaves out rejected damage and removed charges", () => {
    const s = summarize(trip, { ...base, decisions: { 0: { status: "skip", amount: "180" } }, removed: ["fuel"] });
    expect(s.charges.map((c) => c.id)).toEqual(["mileage"]);
  });
  it("needs readings even when the AI could not provide them", () =>
    expect(summarize(trip, emptyReview).todo).toEqual(["Enter the return mileage and fuel."]));
});

it("parses amounts strictly", () => {
  expect(parseAmount("$1,180.50")).toBe(118050);
  for (const bad of ["", "0", "-5", "abc", "1.234", "1e5"]) expect(parseAmount(bad)).toBeNull();
});

describe("renterMessage", () => {
  const charges = summarize(trip, { ...base, decisions: { 0: { status: "charge", amount: "180" } } }).charges;
  it("states the total and the deposit split", () => {
    const text = renterMessage(trip, charges, DEMO_NOW);
    expect(text).toContain("Total: $238.00");
    expect(text).toContain("take $238.00 from your deposit hold and release the other $262.00");
  });
  it("releases the hold on a clean trip", () =>
    expect(renterMessage(getTrip("T-1045")!, [], DEMO_NOW)).toContain("releasing your $300.00 deposit hold"));
  it("asks for payment instead of using an expired hold", () => {
    const text = renterMessage(getTrip("T-1031")!, charges, DEMO_NOW);
    expect(text).toContain("payment link for $238.00");
    expect(text).not.toContain("deposit hold");
  });
});

it("has a valid saved result for every sample trip", () => {
  for (const t of TRIPS) expect(() => analysisSchema.parse(savedResults[t.id].analysis)).not.toThrow();
});
