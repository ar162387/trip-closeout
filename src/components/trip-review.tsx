"use client";
import Link from "next/link";
import { useState } from "react";
import type { AnalysisResult } from "@/lib/analysis";
import { formatMoney, holdStatus, settle } from "@/lib/closeout";
import { FUEL_LEVELS, formatTime } from "@/lib/format";
import { summarize, type Decision } from "@/lib/review";
import { DEMO_NOW } from "@/lib/trips";
import { ANGLES, type Angle, type Trip } from "@/lib/types";
import { HoldBadge } from "./hold-badge";
import { Closeup, Photo } from "./photos";
import { useReview } from "./use-review";

const NAMES: Record<Angle, string> = { front: "Front", rear: "Rear", dash: "Dashboard" };
const field = "rounded border border-line bg-white px-3 py-2";
const card = "rounded-lg border border-line bg-white p-4 sm:p-6";
const primary = "inline-block rounded bg-action px-4 py-2.5 font-medium text-white hover:bg-action-dark disabled:opacity-60";

async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function TripReview({ trip, live }: { trip: Trip; live: boolean }) {
  const [review, update] = useReview(trip.id);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const { result } = review;
  const findings = result?.analysis.findings ?? [];
  const { suggested, charges, todo } = summarize(trip, review);
  const money = settle(trip, charges, DEMO_NOW);
  const hold = holdStatus(trip, DEMO_NOW);
  const after = (angle: Angle) => review.uploads[angle] ?? trip.photos.after[angle];
  const started = Boolean(result) || review.odometer !== "" || review.fuelEighths !== null;

  async function check() {
    setRunning(true);
    setError("");
    try {
      const form = new FormData();
      for (const angle of ANGLES) {
        const own = review.uploads[angle];
        if (own) form.append(angle, await (await fetch(own)).blob(), `${angle}.jpg`);
      }
      const response = await fetch(`/api/trips/${trip.id}/analyze`, { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      const next = body as AnalysisResult;
      update(() => ({
        result: next,
        odometer: next.analysis.odometer?.toString() ?? "",
        fuelEighths: next.analysis.fuelEighths,
        decisions: {},
        removed: [],
      }));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "The photo check did not finish. Try again.");
    } finally {
      setRunning(false);
    }
  }

  async function replace(angle: Angle, file?: File) {
    if (!file) return;
    try {
      const photo = await shrink(file);
      setError("");
      // A new photo makes the old check out of date.
      update((r) => ({ uploads: { ...r.uploads, [angle]: photo }, result: undefined, decisions: {}, removed: [], odometer: "", fuelEighths: null }));
    } catch {
      setError("That file is not a photo we can read. Use a JPG, PNG or WebP.");
    }
  }

  const decide = (i: number, patch: Partial<Decision>) =>
    update((r) => ({ decisions: { ...r.decisions, [i]: { ...(r.decisions[i] ?? { status: "charge", amount: "" }), ...patch } } }));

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
          <HoldBadge trip={trip} />
        </div>
        <p className="mt-1 text-muted">
          Due {formatTime(trip.dueAt)}, returned {formatTime(trip.returnedAt)}.{" "}
          {hold.state === "expired"
            ? `The ${formatMoney(trip.deposit.holdCents)} hold ended ${formatTime(trip.deposit.expiresAt)}, so any charges need a payment link.`
            : `The ${formatMoney(trip.deposit.holdCents)} hold ends ${formatTime(trip.deposit.expiresAt)}.`}
        </p>
      </div>

      <section className={card}>
        <h2 className="text-lg font-semibold">Photos</h2>
        <div className="mt-4 space-y-5">
          {ANGLES.map((angle) => (
            <div key={angle}>
              <div className="mb-1 grid grid-cols-2 gap-3 text-sm">
                <span><b className="font-semibold">{NAMES[angle]}</b> at pickup</span>
                <span className="flex flex-wrap justify-between gap-x-3">
                  <span>At return</span>
                  {live && (
                    <label className="cursor-pointer text-action underline focus-within:outline-3 focus-within:outline-action">
                      Use my photo
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={running} aria-label={`Use my own return photo, ${NAMES[angle]}`}
                        onChange={(e) => { void replace(angle, e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 items-start gap-3">
                <Photo src={trip.photos.before[angle]} alt={`${NAMES[angle]} at pickup`} />
                <Photo src={after(angle)} alt={`${NAMES[angle]} at return`} boxes={findings.flatMap((f, i) => (f.photo === angle ? [{ box: f.box, number: i + 1 }] : []))} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button type="button" onClick={check} disabled={running} className={primary}>
            {running ? "Comparing photos..." : result ? "Check photos again" : "Check photos"}
          </button>
          <p className="text-sm text-muted" role="status">
            {running && live ? "Claude is looking at all six photos. This usually takes 10 to 20 seconds."
              : result?.source === "live" ? "Checked live by Claude."
              : result ? `Saved result from a real Claude check on ${formatTime(result.ranAt)}.`
              : live ? "Claude compares the photos and reads the dashboard."
              : "This copy shows a saved result from a real Claude check."}
          </p>
        </div>
        {error && <p role="alert" className="mt-3 rounded bg-stop-soft px-3 py-2 text-stop">{error}</p>}
      </section>

      {result && (
        <section className={card}>
          <h2 className="text-lg font-semibold">{findings.length ? "Possible new damage" : "No new damage found"}</h2>
          <p className="mt-1 text-muted">{findings.length ? "Claude can be wrong. Look closely, then decide." : "Take a quick look at the photos yourself before you finish."}</p>
          {findings.map((f, i) => {
            const decision = review.decisions[i];
            return (
              <div key={i} className="mt-5 border-t border-line pt-5">
                <h3 className="font-semibold">{i + 1}. {f.part.charAt(0).toUpperCase() + f.part.slice(1)}</h3>
                <p>{f.description} <span className="text-muted">Claude&apos;s confidence: {f.confidence}.</span></p>
                <div className="my-3 grid grid-cols-2 gap-3">
                  <Closeup src={trip.photos.before[f.photo]} box={f.box} label="At pickup" />
                  <Closeup src={after(f.photo)} box={f.box} label="At return" />
                </div>
                <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <legend className="sr-only">Decision for {f.part}</legend>
                  <label className="flex items-center gap-2"><input type="radio" name={`f${i}`} checked={decision?.status === "charge"} onChange={() => decide(i, { status: "charge" })} />New damage, charge for it</label>
                  <label className="flex items-center gap-2"><input type="radio" name={`f${i}`} checked={decision?.status === "skip"} onChange={() => decide(i, { status: "skip" })} />Do not charge</label>
                  {decision?.status === "charge" && (
                    <label className="flex items-center gap-2">Repair cost from your estimate, $
                      <input inputMode="decimal" value={decision.amount} onChange={(e) => decide(i, { amount: e.target.value })} className={`${field} w-28`} />
                    </label>
                  )}
                </fieldset>
              </div>
            );
          })}
          {result.analysis.alreadyThere.length > 0 && (
            <div className="mt-5 rounded bg-page p-3">
              <p className="font-medium">Already there at pickup, not charged</p>
              <ul className="list-inside list-disc text-muted">{result.analysis.alreadyThere.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className="text-lg font-semibold">Mileage and fuel</h2>
        <p className="mt-1 text-muted">{result ? "Read from the dashboard photo. Correct them if they are wrong." : "Filled in by the photo check, or enter them yourself."}</p>
        <div className="mt-4 flex flex-wrap gap-6">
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
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Charges</h2>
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
          {charges.filter((c) => c.kind === "damage").map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-4 py-3">
              <span><span className="font-medium">{c.label}</span><span className="block text-sm text-muted">{c.detail}</span></span>
              <span className="tabular-nums">{formatMoney(c.cents)}</span>
            </li>
          ))}
          {started && todo.length === 0 && charges.length === 0 && <li className="py-3 text-muted">Nothing to charge.</li>}
        </ul>

        {review.extraDamage ? (
          <div className="mt-2 flex flex-wrap items-end gap-3 rounded bg-page p-3">
            <label className="grow"><span className="mb-1 block text-sm">What did the check miss?</span>
              <input value={review.extraDamage.label} maxLength={80} onChange={(e) => { const label = e.target.value; update((r) => ({ extraDamage: { amount: r.extraDamage?.amount ?? "", label } })); }} className={`${field} w-full`} /></label>
            <label><span className="mb-1 block text-sm">Cost, $</span>
              <input inputMode="decimal" value={review.extraDamage.amount} onChange={(e) => { const amount = e.target.value; update((r) => ({ extraDamage: { label: r.extraDamage?.label ?? "", amount } })); }} className={`${field} w-28`} /></label>
            <button type="button" onClick={() => update(() => ({ extraDamage: null }))} className="py-2 text-action underline">Remove</button>
          </div>
        ) : (
          <button type="button" onClick={() => update(() => ({ extraDamage: { label: "", amount: "" } }))} className="mt-2 text-action underline">Add damage the check missed</button>
        )}

        <dl className="mt-5 space-y-1 border-t border-line pt-4 tabular-nums">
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
