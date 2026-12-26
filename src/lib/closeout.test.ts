import { describe, expect, it } from "vitest";
import { holdStatus, readingProblem, ruleCharges, settle } from "./closeout";
import { DEMO_NOW, getTrip } from "./trips";

const damaged = getTrip("T-1042")!;
const clean = getTrip("T-1045")!;
const expired = getTrip("T-1031")!;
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
    expect(holdStatus(damaged, DEMO_NOW)).toMatchObject({ state: "urgent", text: "Hold ends in 9 hours" });
    expect(holdStatus(clean, DEMO_NOW).state).toBe("safe");
    expect(holdStatus(expired, DEMO_NOW).state).toBe("expired");
  });
  it("expires at the exact deadline", () =>
    expect(holdStatus(damaged, new Date(damaged.deposit.expiresAt)).state).toBe("expired"));
});

describe("settle", () => {
  const charge = (cents: number) => [{ id: "x", kind: "damage" as const, label: "", detail: "", cents }];
  it("takes from the hold and releases the rest", () =>
    expect(settle(damaged, charge(23800), DEMO_NOW)).toEqual({ totalCents: 23800, fromDepositCents: 23800, releasedCents: 26200, toInvoiceCents: 0 }));
  it("invoices whatever the hold does not cover", () =>
    expect(settle(damaged, charge(65000), DEMO_NOW)).toMatchObject({ fromDepositCents: 50000, releasedCents: 0, toInvoiceCents: 15000 }));
  it("cannot use an expired hold", () =>
    expect(settle(expired, charge(8000), DEMO_NOW)).toMatchObject({ fromDepositCents: 0, releasedCents: 0, toInvoiceCents: 8000 }));
});
