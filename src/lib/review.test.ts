import { describe, expect, it } from "vitest";
import { emptyReview, newDamage, parseAmount, renterMessage, summarize, type Review } from "./review";
import { NOW, clean, damaged as trip, expired, look, photos } from "./fixtures";

const read: Review = { ...emptyReview, photos, odometer: "42620", fuelEighths: 6 };
const scratch = { ...newDamage, label: "scratch on rear bumper", isNew: true, amount: "180" };
const mine: Review = { ...read, sawDamage: true, ownDamage: [scratch] };
const total = (r: Review) => summarize(trip, r).charges.reduce((n, c) => n + c.cents, 0);

describe("the operator's own check", () => {
  it("finishes a clean return without any AI", () => {
    const s = summarize(clean, { ...emptyReview, photos, sawDamage: false, odometer: "31870", fuelEighths: 8 });
    expect(s).toMatchObject({ todo: [], charges: [] });
  });
  it("needs all three return photos", () =>
    expect(summarize(trip, { ...mine, photos: { front: photos.front } }).todo).toEqual(["Add the rear, dashboard return photos."]));
  it("asks about damage before anything else", () => {
    expect(summarize(trip, { ...emptyReview, photos }).todo[0]).toBe("Say whether you saw any damage.");
    expect(summarize(trip, { ...read, sawDamage: true }).todo).toEqual(["Add the damage you saw."]);
  });
  it("charges new damage", () => {
    expect(summarize(trip, mine).todo).toEqual([]);
    expect(total(mine)).toBe(23800);
  });
  it("does not charge damage that was there at pickup", () => {
    const r = { ...mine, ownDamage: [{ ...scratch, isNew: false }] };
    expect(summarize(trip, r).todo).toEqual([]);
    expect(total(r)).toBe(5800);
  });
  it("needs a comparison, a description and a cost", () => {
    const t = (patch: object) => summarize(trip, { ...mine, ownDamage: [{ ...scratch, ...patch }] }).todo;
    expect(t({ isNew: null })[0]).toMatch(/is new/);
    expect(t({ label: " " })[0]).toMatch(/Describe/);
    expect(t({ amount: "" })[0]).toMatch(/repair cost/);
  });
  it("ignores notes if the operator changes the answer to no damage", () =>
    expect(total({ ...mine, sawDamage: false })).toBe(5800));
  it("leaves out charges the operator removed", () => expect(total({ ...mine, removed: ["fuel"] })).toBe(22200));
});

describe("Claude's check", () => {
  const looked = { ...mine, look };
  it("needs a decision on every finding", () => expect(summarize(trip, looked).todo).toHaveLength(1));
  it("stops when the return photos show a different car", () =>
    expect(summarize(trip, { ...mine, look: { ...look, data: { sameCar: false, findings: [], alreadyThere: [] } } }).todo[0]).toMatch(/different car/));
  it("does not charge twice for damage already on the operator's list", () =>
    expect(total({ ...looked, decisions: { 0: { status: "listed", amount: "" } } })).toBe(23800));
  it("adds damage the operator missed", () =>
    expect(total({ ...looked, sawDamage: false, decisions: { 0: { status: "charge", amount: "180" } } })).toBe(23800));
});

it("parses amounts strictly", () => {
  expect(parseAmount("$1,180.50")).toBe(118050);
  for (const bad of ["", "0", "-5", "abc", "1.234", "1e5"]) expect(parseAmount(bad)).toBeNull();
});

describe("renterMessage", () => {
  const { charges } = summarize(trip, mine);
  it("states the total and the deposit split", () => {
    const text = renterMessage(trip, charges, NOW);
    expect(text).toContain("Total: $238.00");
    expect(text).toContain("take $238.00 from your deposit hold and release the other $262.00");
  });
  it("releases the hold on a clean trip", () =>
    expect(renterMessage(clean, [], NOW)).toContain("releasing your $300.00 deposit hold"));
  it("asks for payment instead of using an expired hold", () => {
    const text = renterMessage(expired, charges, NOW);
    expect(text).toContain("payment link for $238.00");
    expect(text).not.toContain("deposit hold");
  });
});
