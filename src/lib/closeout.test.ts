import { describe, expect, it } from "vitest";
import { holdStatus, readingProblem, ruleCharges, settle, tripTerms } from "./closeout";
import { NOW, clean, damaged, expired } from "./fixtures";

const at = (iso: string) => ({ ...clean, returnedAt: iso });
const cleanBack = { odometer: 31800, fuelEighths: 8 };

describe("ruleCharges", () => {
  it("charges extra miles and missing fuel", () => {
    const c = ruleCharges(damaged, { odometer: 42620, fuelEighths: 6 });
    expect(c.map((x) => [x.kind, x.cents])).toEqual([["mileage", 4200], ["fuel", 1600]]);
  });
  it("charges nothing for a clean return", () => expect(ruleCharges(clean, cleanBack)).toEqual([]));
  it("does not charge at exactly the mileage limit, but does one mile over", () => {
    expect(ruleCharges(clean, { odometer: 31960, fuelEighths: 8 })).toEqual([]);
    expect(ruleCharges(clean, { odometer: 31961, fuelEighths: 8 })[0].cents).toBe(35);
  });
  it("never credits a renter for returning extra fuel", () =>
    expect(ruleCharges({ ...clean, pickup: { ...clean.pickup, fuelEighths: 4 } }, cleanBack)).toEqual([]));
  it("allows the grace period, then bills each started hour", () => {
    expect(ruleCharges(at("2027-01-08T09:30:00-05:00"), cleanBack)).toEqual([]);
    expect(ruleCharges(at("2027-01-08T09:31:00-05:00"), cleanBack)[0].cents).toBe(1500);
    expect(ruleCharges(at("2027-01-08T10:31:00-05:00"), cleanBack)[0].cents).toBe(3000);
  });
  it("refuses impossible readings", () => {
    expect(() => ruleCharges(damaged, { odometer: 42000, fuelEighths: 8 })).toThrow(/lower than at pickup/);
    expect(readingProblem(damaged, { odometer: NaN, fuelEighths: 8 })).not.toBeNull();
    expect(readingProblem(damaged, { odometer: 42620, fuelEighths: 9 })).not.toBeNull();
  });
});

describe("deposit hold", () => {
  it("knows safe, urgent and expired holds", () => {
    expect(holdStatus(damaged, NOW)).toMatchObject({ state: "urgent", text: "Hold ends in 9 hours" });
    expect(holdStatus(clean, NOW).state).toBe("safe");
    expect(holdStatus(expired, NOW).state).toBe("expired");
  });
  it("expires at the exact deadline", () =>
    expect(holdStatus(damaged, new Date(damaged.deposit.expiresAt)).state).toBe("expired"));
});

describe("settle", () => {
  const charge = (cents: number) => [{ id: "x", kind: "damage" as const, label: "", detail: "", cents }];
  it("takes from the hold and releases the rest", () =>
    expect(settle(damaged, charge(23800), NOW)).toEqual({ totalCents: 23800, fromDepositCents: 23800, releasedCents: 26200, toInvoiceCents: 0 }));
  it("invoices whatever the hold does not cover", () =>
    expect(settle(damaged, charge(65000), NOW)).toMatchObject({ fromDepositCents: 50000, releasedCents: 0, toInvoiceCents: 15000 }));
  it("cannot use an expired hold", () =>
    expect(settle(expired, charge(8000), NOW)).toMatchObject({ fromDepositCents: 0, releasedCents: 0, toInvoiceCents: 8000 }));
});

describe("tripTerms", () => {
  const pricing = { dailyCents: 5500, milesPerDay: 60, extraMileCents: 35, fuelEighthCents: 800, lateGraceMinutes: 30, lateHourCents: 1500, holdCents: 50000 };
  it("counts each started day and multiplies the included miles", () => {
    expect(tripTerms(pricing, "2027-01-01T10:00:00Z", "2027-01-04T10:00:00Z")).toMatchObject({ days: 3, rules: { includedMiles: 180 } });
    expect(tripTerms(pricing, "2027-01-01T10:00:00Z", "2027-01-04T11:00:00Z").days).toBe(4);
  });
  it("ends the deposit hold 7 days after pickup", () =>
    expect(tripTerms(pricing, "2027-01-01T10:00:00Z", "2027-01-10T10:00:00Z").deposit).toEqual({ holdCents: 50000, expiresAt: "2027-01-08T10:00:00.000Z" }));
});
