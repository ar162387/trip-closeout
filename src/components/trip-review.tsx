"use client";
import Link from "next/link";
import { useState } from "react";
import type { AiResult, Dash, Look, Task } from "@/lib/analysis";
import { formatMoney, holdStatus, settle } from "@/lib/closeout";
import { FUEL_LEVELS, formatTime } from "@/lib/format";
import { summarize } from "@/lib/review";
import { DEMO_NOW } from "@/lib/trips";
import type { Trip } from "@/lib/types";
import { HoldBadge } from "./hold-badge";
import { OwnCheck } from "./own-check";
import { PhotoPair } from "./photo-pair";
import { SecondLook } from "./second-look";
import { card, field, primary, secondary } from "./ui";
import { keyHeader, useConnection } from "./use-connection";
import { useReview } from "./use-review";

export function TripReview({ trip }: { trip: Trip }) {
  const [review, update] = useReview(trip.id);
  const connection = useConnection();
  const live = connection.via !== "saved";
  const [running, setRunning] = useState<Task | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Task, string>>>({});

  const { suggested, damage, charges, todo } = summarize(trip, review);
  const money = settle(trip, charges, DEMO_NOW);
  const hold = holdStatus(trip, DEMO_NOW);

  async function ask<T extends Dash | Look>(task: Task): Promise<AiResult<T> | null> {
    setRunning(task);
    setErrors({});
    try {
      const form = new FormData();
      form.append("task", task);
      form.append("via", connection.via);
      for (const angle of task === "dash" ? (["dash"] as const) : (["front", "rear"] as const)) {
        const own = review.uploads[angle];
        if (own) form.append(angle, await (await fetch(own)).blob(), `${angle}.jpg`);
      }
      const response = await fetch(`/api/trips/${trip.id}/analyze`, { method: "POST", headers: keyHeader(connection), body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      return body as AiResult<T>;
    } catch (e) {
      setErrors({ [task]: e instanceof Error && e.message ? e.message : "The AI did not finish. Try again, or carry on without it." });
      return null;
    } finally {
      setRunning(null);
    }
  }

  async function readDash() {
    const dash = await ask<Dash>("dash");
    if (!dash) return;
    const { odometer, fuelEighths } = dash.data;
    // Keep what the operator typed for anything the AI could not read.
    update((r) => ({ dash, odometer: odometer?.toString() ?? r.odometer, fuelEighths: fuelEighths ?? r.fuelEighths }));
    if (odometer === null || fuelEighths === null) setErrors({ dash: "The AI could not read everything in that photo. Fill in the rest yourself." });
  }
  async function secondLook() {
    const look = await ask<Look>("look");
    if (look) update(() => ({ look, decisions: {} }));
  }

  if (review.closed)
    return (
      <div className={card}>
        <h1 className="text-xl font-semibold">{trip.id} is closed</h1>
        <p className="mb-4 mt-1 text-muted">The renter message is ready to view again.</p>
        <Link href={`/trips/${trip.id}/message`} className={primary}>View message</Link>
      </div>
    );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-action underline">All returned cars</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{trip.renter}, {trip.car}</h1>
          <HoldBadge trip={trip} withAmount />
        </div>
        <p className="mt-1 text-muted">
          Due {formatTime(trip.dueAt)}, returned {formatTime(trip.returnedAt)}.{" "}
          {hold.state === "expired"
            ? `The deposit hold ended ${formatTime(trip.deposit.expiresAt)}, so any charges need a payment link.`
            : `Use the deposit before ${formatTime(trip.deposit.expiresAt)}.`}
        </p>
      </div>

      <OwnCheck trip={trip} live={live} busy={running !== null} review={review} update={update} />

      <section className={card}>
        <h2 className="text-lg font-semibold">2. Mileage and fuel</h2>
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-4">
          <label className="block">
            <span className="mb-1 block text-sm">Return mileage (pickup {trip.pickup.odometer.toLocaleString("en-US")})</span>
            <input inputMode="numeric" value={review.odometer} onChange={(e) => { const odometer = e.target.value.replace(/\D/g, "").slice(0, 7); update(() => ({ odometer })); }} className={`${field} w-40`} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm">Return fuel (pickup {FUEL_LEVELS[trip.pickup.fuelEighths]})</span>
            <select value={review.fuelEighths ?? ""} onChange={(e) => { const v = e.target.value; update(() => ({ fuelEighths: v === "" ? null : Number(v) })); }} className={`${field} w-40`}>
              <option value="">Choose</option>
              {FUEL_LEVELS.map((name, i) => <option key={name} value={i}>{name}</option>)}
            </select>
          </label>
          <button type="button" onClick={readDash} disabled={running !== null} className={secondary}>{running === "dash" ? "Reading..." : "Read from photo"}</button>
        </div>
        <p role="status" className="mt-2 text-sm text-muted">
          {review.dash ? `Read by Claude${review.dash.source === "saved" ? " (saved result)" : ""}. Correct it if it is wrong.` : ""}
        </p>
        {errors.dash && <p role="alert" className="mt-2 rounded bg-stop-soft px-3 py-2 text-stop">{errors.dash}</p>}
        <details className="mt-3">
          <summary className="cursor-pointer text-action underline">Show the dashboard photos</summary>
          <div className="mt-3"><PhotoPair trip={trip} angle="dash" review={review} update={update} canReplace={live && !running} /></div>
        </details>
      </section>

      <SecondLook trip={trip} live={live} running={running === "look"} busy={running !== null} error={errors.look ?? ""} review={review} update={update} onAsk={secondLook} />

      <section className={card}>
        <h2 className="text-lg font-semibold">3. Charges</h2>
        <ul className="mt-3 divide-y divide-line">
          {suggested.map((c) => {
            const off = review.removed.includes(c.id);
            return (
              <li key={c.id} className="flex items-start justify-between gap-4 py-3">
                <label className="flex items-start gap-3">
                  <input type="checkbox" className="mt-1.5" checked={!off} onChange={() => update((r) => ({ removed: off ? r.removed.filter((x) => x !== c.id) : [...r.removed, c.id] }))} />
                  <span><span className={off ? "text-muted line-through" : "font-medium"}>{c.label}</span><span className="block text-sm text-muted">{c.detail}</span></span>
                </label>
                <span className={`tabular-nums ${off ? "text-muted line-through" : ""}`}>{formatMoney(c.cents)}</span>
              </li>
            );
          })}
          {damage.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-4 py-3">
              <span><span className="font-medium">{c.label}</span><span className="block text-sm text-muted">{c.detail}</span></span>
              <span className="tabular-nums">{formatMoney(c.cents)}</span>
            </li>
          ))}
          {todo.length === 0 && charges.length === 0 && <li className="py-3 text-muted">Nothing to charge.</li>}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-line pt-4 tabular-nums">
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{formatMoney(money.totalCents)}</dd></div>
          {hold.state !== "expired" && <div className="flex justify-between text-muted"><dt>From the deposit hold</dt><dd>{formatMoney(money.fromDepositCents)}</dd></div>}
          {hold.state !== "expired" && <div className="flex justify-between text-muted"><dt>Hold released to renter</dt><dd>{formatMoney(money.releasedCents)}</dd></div>}
          {money.toInvoiceCents > 0 && <div className="flex justify-between text-stop"><dt>{hold.state === "expired" ? "Hold expired, request by payment link" : "Above the hold, request by payment link"}</dt><dd>{formatMoney(money.toInvoiceCents)}</dd></div>}
        </dl>
        <div className="mt-6">
          {todo.length > 0 ? (
            <div className="rounded bg-urgent-soft p-3 text-urgent">
              <p className="font-medium">Before you finish</p>
              <ul className="list-inside list-disc">{todo.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ) : (
            <Link href={`/trips/${trip.id}/message`} className={primary}>Approve and write message</Link>
          )}
        </div>
      </section>
    </div>
  );
}
