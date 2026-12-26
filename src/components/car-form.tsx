"use client";
import { useState, useTransition } from "react";
import { saveCar } from "@/app/actions";
import { FUEL_LEVELS } from "@/lib/format";
import { parseMoney } from "@/lib/review";
import { ANGLES, type Car, type PhotoSet } from "@/lib/types";
import { PhotoSlot } from "./photo-slot";
import { NAMES } from "./photos";
import { PageTitle } from "./parts";
import { alert, card, field, label as labelStyle, primary } from "./ui";

const MONEY = { dailyCents: "Price per day, $", extraMileCents: "Extra mile, $", fuelEighthCents: "Missing fuel per eighth, $", lateHourCents: "Late return per hour, $", holdCents: "Deposit hold, $" };
const COUNT = { milesPerDay: "Miles included per day", lateGraceMinutes: "Free late minutes" };
const starting = { dailyCents: 5500, milesPerDay: 100, extraMileCents: 35, fuelEighthCents: 800, lateGraceMinutes: 30, lateHourCents: 1500, holdCents: 50000 };

export function CarForm({ car }: { car: Car | null }) {
  const [photos, setPhotos] = useState<Partial<PhotoSet>>(car?.photos ?? {});
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const pricing = car?.pricing ?? starting;

  function save(form: FormData) {
    const text = (name: string) => String(form.get(name) ?? "");
    const money = Object.keys(MONEY).map((k) => [k, parseMoney(text(k))] as const);
    if (money.some(([, cents]) => cents === null)) return setError("Enter prices as amounts, for example 55 or 0.35.");
    if (!photos.front || !photos.rear || !photos.dash) return setError("Add all three photos.");
    const input = {
      name: text("name"), plate: text("plate"), odometer: Number(text("odometer")), fuelEighths: Number(text("fuel")),
      pricing: { ...Object.fromEntries(money), ...Object.fromEntries(Object.keys(COUNT).map((k) => [k, Number(text(k))])) } as unknown as Car["pricing"],
      photos: photos as PhotoSet,
    };
    setError("");
    start(async () => {
      const problem = await saveCar(car?.id ?? null, input);
      if (problem) setError(problem.error);
    });
  }

  const box = (name: string, label: string, props: React.ComponentProps<"input">) => (
    <label key={name} className="block"><span className={labelStyle}>{label}</span><input name={name} required className={`${field} w-full`} {...props} /></label>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(new FormData(e.currentTarget)); }} className="space-y-6">
      <PageTitle back={car ? { href: `/cars/${car.id}`, name: car.name } : { href: "/", name: "Your cars" }} title={car ? "Edit car and prices" : "Add a car"}>
        {car && <p>New prices apply from the next trip. A trip already under way keeps its own.</p>}
      </PageTitle>
      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold">Car</h2>
        <div className="grid gap-4 sm:grid-cols-2">
        {box("name", "Car", { defaultValue: car?.name, maxLength: 60, placeholder: "Honda Civic, black" })}
        {box("plate", "Plate", { defaultValue: car?.plate, maxLength: 15 })}
        {box("odometer", "Mileage now", { type: "number", min: 0, max: 9999999, defaultValue: car?.odometer })}
        <label className="block"><span className={labelStyle}>Fuel now</span>
          <select name="fuel" defaultValue={car?.fuelEighths ?? 8} className={`${field} w-full`}>{FUEL_LEVELS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
        </div>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Prices</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(MONEY).map(([k, label]) => box(k, label, { inputMode: "decimal", defaultValue: pricing[k as keyof typeof MONEY] / 100 }))}
          {Object.entries(COUNT).map(([k, label]) => box(k, label, { type: "number", min: 0, max: 1440, defaultValue: pricing[k as keyof typeof COUNT] }))}
        </div>
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Photos of the car now</h2>
        <p className="mt-1 text-muted">The next return is compared with these. Replace them after a repair.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {ANGLES.map((a) => <PhotoSlot key={a} label={`${NAMES[a]} photo`} photo={photos[a]} disabled={saving} onPhoto={(id) => setPhotos((p) => ({ ...p, [a]: id }))} />)}
        </div>
      </section>
      {error && <p role="alert" className={alert}>{error}</p>}
      <button type="submit" disabled={saving} className={primary}>{saving ? "Saving..." : "Save car"}</button>
    </form>
  );
}
