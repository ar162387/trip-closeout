"use client";
import { useState, useTransition } from "react";
import { startTrip } from "@/app/actions";
import { FUEL_LEVELS } from "@/lib/format";
import type { Car } from "@/lib/types";
import { card, field, primary } from "./ui";

export function StartTrip({ car, start, due }: { car: Car; start: string; due: string }) {
  const [error, setError] = useState("");
  const [saving, begin] = useTransition();

  function submit(form: FormData) {
    const time = (name: string) => new Date(String(form.get(name))).toISOString();
    setError("");
    begin(async () => {
      const problem = await startTrip(car.id, {
        renter: String(form.get("renter")), startedAt: time("start"), dueAt: time("due"), odometer: Number(form.get("odometer")), fuelEighths: Number(form.get("fuel")),
      });
      if (problem) setError(problem.error);
    });
  }

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Start a trip</h2>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label><span className="mb-1 block text-sm">Renter</span><input name="renter" required maxLength={60} autoComplete="off" className={`${field} w-full`} /></label>
        <label><span className="mb-1 block text-sm">Pickup time</span><input name="start" type="datetime-local" required defaultValue={start} className={`${field} w-full`} /></label>
        <label><span className="mb-1 block text-sm">Due back</span><input name="due" type="datetime-local" required defaultValue={due} className={`${field} w-full`} /></label>
        <label><span className="mb-1 block text-sm">Mileage at pickup</span><input name="odometer" type="number" required min={car.odometer} max={9999999} defaultValue={car.odometer} className={`${field} w-full`} /></label>
        <label><span className="mb-1 block text-sm">Fuel at pickup</span>
          <select name="fuel" defaultValue={car.fuelEighths} className={`${field} w-full`}>{FUEL_LEVELS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
        <div className="flex items-end"><button type="submit" disabled={saving} className={primary}>{saving ? "Starting..." : "Start trip"}</button></div>
      </form>
      {error && <p role="alert" className="mt-3 rounded bg-stop-soft px-3 py-2 text-stop">{error}</p>}
    </section>
  );
}
