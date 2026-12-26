"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { closeTrip, saveReview } from "@/app/actions";
import type { AiResult, Dash, Look, Task } from "@/lib/analysis";
import { formatMoney, holdStatus, settle } from "@/lib/closeout";
import { FUEL_LEVELS, formatTime, inputTime, plural } from "@/lib/format";
import { summarize, type Review } from "@/lib/review";
import { ANGLES, type Angle, type Trip } from "@/lib/types";
import { DamageCheck } from "./damage-check";
import { HoldBadge } from "./hold-badge";
import { PhotoSlot } from "./photo-slot";
import { NAMES, Photo } from "./photos";
import { card, field, primary, secondary } from "./ui";
import { keyHeader, openConnect, useConnection } from "./use-connection";

export function TripReview({ trip: started, saved, now: openedAt }: { trip: Trip; saved: Review; now: string }) {
  const [review, setReview] = useState(saved);
  const connection = useConnection();
  const [running, setRunning] = useState<Task[]>([]);
  const [errors, setErrors] = useState<Partial<Record<Task, string>>>({});
  const [closeError, setCloseError] = useState("");
  const [closing, startClosing] = useTransition();

  // Every change is saved shortly after it is made, so the check can be finished later.
  const changed = useRef(false);
  const update = (patch: (r: Review) => Partial<Review>) => {
    changed.current = true;
    setReview((r) => ({ ...r, ...patch(r) }));
  };
  useEffect(() => {
    if (!changed.current) return;
    const timer = setTimeout(() => void saveReview(started.id, review).catch(() => {}), 300);
    return () => clearTimeout(timer);
  }, [started.id, review]);

  const trip = { ...started, returnedAt: review.returnedAt };
  const now = new Date(openedAt);
  const { suggested, damage, charges, todo } = summarize(trip, review);
  const money = settle(trip, charges, now);
  const hold = holdStatus(trip, now);
  const busy = running.length > 0;
  const allPhotos = ANGLES.every((a) => review.photos[a]);
  // The newest photos, so an answer about replaced ones is never used.
  const latest = useRef(saved.photos);

  async function ask<T extends Dash | Look>(task: Task): Promise<AiResult<T> | null> {
    const photos = latest.current;
    try {
      const response = await fetch(`/api/trips/${trip.id}/analyze`, {
        method: "POST",
        headers: { "content-type": "application/json", ...keyHeader(connection) },
        body: JSON.stringify({ task, via: connection.via, photos }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      return photos === latest.current ? (body as AiResult<T>) : null;
    } catch (e) {
      setErrors((x) => ({ ...x, [task]: e instanceof Error && e.message ? e.message : "Claude did not finish. Try again, or fill it in yourself." }));
      return null;
    } finally {
      setRunning((r) => r.filter((t) => t !== task));
    }
  }
  async function readDash() {
    const dash = await ask<Dash>("dash");
    if (!dash) return;
    const { odometer, fuelEighths } = dash.data;
    // Keep what the operator typed for anything Claude could not read.
    update((r) => ({ dash, odometer: odometer?.toString() ?? r.odometer, fuelEighths: fuelEighths ?? r.fuelEighths }));
    if (odometer === null || fuelEighths === null) setErrors((x) => ({ ...x, dash: "Claude could not read everything in that photo. Fill in the rest yourself." }));
  }
  async function findDamage() {
    const look = await ask<Look>("look");
    if (look) update(() => ({ look, decisions: {} }));
  }
  function check(tasks: Task[]) {
    if (connection.via === "none") return void openConnect();
    setErrors({});
    setRunning(tasks);
    if (tasks.includes("dash")) void readDash();
    if (tasks.includes("look")) void findDamage();
  }

  // Answers based on an old photo are out of date.
  function addPhoto(angle: Angle, id: string) {
    latest.current = { ...latest.current, [angle]: id };
    update((r) => ({ photos: { ...r.photos, [angle]: id }, ...(angle === "dash" ? { dash: undefined, odometer: "", fuelEighths: null } : { look: undefined, decisions: {} }) }));
    // Once Claude is connected, the check starts by itself when the last photo is in.
    if (connection.via === "none" || !ANGLES.every((a) => latest.current[a])) return;
    const tasks: Task[] = [];
    if (angle === "dash" || !review.dash) tasks.push("dash");
    if (angle !== "dash" || !review.look) tasks.push("look");
    check(tasks);
  }

  function finish() {
    setCloseError("");
    changed.current = false;
    startClosing(async () => {
      const problem = await closeTrip(trip.id, review);
      if (problem) setCloseError(problem.error);
    });
  }

  const top = (
    <div>
      <Link href="/" className="text-sm text-action underline">Your cars</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{trip.renter}, {trip.car}</h1>
        <HoldBadge trip={trip} now={now} />
      </div>
      <p className="mt-1 text-muted">
        T-{trip.id}, {trip.plate}. {plural(trip.days, "day")} at {formatMoney(trip.dailyCents)}, {plural(trip.rules.includedMiles, "mile")} included. Due {formatTime(trip.dueAt)}.{" "}
        {hold.state === "expired"
          ? `The deposit hold ended ${formatTime(trip.deposit.expiresAt)}, so any charges need a payment link.`
          : `Use the deposit before ${formatTime(trip.deposit.expiresAt)}.`}
      </p>
    </div>
  );
  if (!review.returnedAt)
    return (
      <div className="space-y-6">
        {top}
        <section className={card}>
          <h2 className="text-lg font-semibold">Is the car back?</h2>
          <p className="mb-4 mt-1 text-muted">Take a photo of the front, the rear and the dashboard, then start the check.</p>
          <button type="button" onClick={() => update(() => ({ returnedAt: new Date().toISOString() }))} className={primary}>The car is back</button>
        </section>
      </div>
    );

  return (
    <div className="space-y-6">
      {top}
      <section className={card}>
        <h2 className="text-lg font-semibold">1. Return photos</h2>
        <label className="mt-3 flex flex-wrap items-center gap-2">Returned
          <input type="datetime-local" value={inputTime(review.returnedAt)} onChange={(e) => { const t = new Date(e.target.value); if (!Number.isNaN(t.getTime())) update(() => ({ returnedAt: t.toISOString() })); }} className={field} /></label>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {ANGLES.map((a) => (
            <div key={a} className="grid grid-cols-2 items-start gap-3 sm:grid-cols-1">
              <figure><Photo src={trip.before[a]} alt={`${NAMES[a]} at pickup`} /><figcaption className="mt-1 text-sm text-muted">{NAMES[a]} at pickup</figcaption></figure>
              <PhotoSlot label={`${NAMES[a]} return photo`} photo={review.photos[a]} disabled={busy || closing} onPhoto={(id) => addPhoto(a, id)} />
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => check(["dash", "look"])} disabled={busy || !allPhotos} className={primary}>{busy ? "Checking..." : review.look ? "Check again with Claude" : "Check photos with Claude"}</button>
          <p role="status" className="text-sm text-muted">{busy ? "Claude is checking your photos. This usually takes 10 to 20 seconds." : review.look ? `Checked by Claude ${formatTime(review.look.ranAt)}.` : connection.via === "none" ? "Finds new damage and reads mileage and fuel. You can also fill everything in yourself." : "Starts by itself once all three photos are added."}</p>
        </div>
        {errors.look && <p role="alert" className="mt-3 rounded bg-stop-soft px-3 py-2 text-stop">{errors.look}</p>}
      </section>

      <DamageCheck trip={trip} review={review} update={update} />

      <section className={card}>
        <h2 className="text-lg font-semibold">3. Mileage and fuel</h2>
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
        </div>
        <p role="status" className="mt-2 text-sm text-muted">{review.dash ? "Read by Claude. Correct it if it is wrong." : ""}</p>
        {errors.dash && <p role="alert" className="mt-2 rounded bg-stop-soft px-3 py-2 text-stop">{errors.dash}</p>}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">4. Charges</h2>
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
          {busy ? (
            <p role="status" className="rounded bg-urgent-soft p-3 font-medium text-urgent">Wait for Claude to finish checking the photos before you close this return.</p>
          ) : todo.length > 0 ? (
            <div className="rounded bg-urgent-soft p-3 text-urgent">
              <p className="font-medium">Before you finish</p>
              <ul className="list-inside list-disc">{todo.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ) : (
            <>
              {!review.look && (
                <div className="mb-4 rounded bg-urgent-soft p-3 text-urgent">
                  <p className="font-medium">Claude has not checked these photos for damage</p>
                  <p>If you close now, only the damage you added yourself will be charged.</p>
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                {!review.look && <button type="button" onClick={() => check(review.dash ? ["look"] : ["dash", "look"])} disabled={closing} className={primary}>Check photos with Claude</button>}
                <button type="button" onClick={finish} disabled={closing} className={review.look ? primary : secondary}>{closing ? "Closing..." : review.look ? "Approve and close return" : "Close without Claude's check"}</button>
              </div>
              <p className="mt-2 text-sm text-muted">This writes the message to {trip.renter} and saves the return photos as the car&apos;s new pickup photos.</p>
            </>
          )}
          {closeError && <p role="alert" className="mt-3 rounded bg-stop-soft px-3 py-2 text-stop">{closeError}</p>}
        </div>
      </section>
    </div>
  );
}
