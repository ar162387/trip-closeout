"use client";
import Link from "next/link";
import { useState } from "react";
import { renterMessage, summarize } from "@/lib/review";
import { DEMO_NOW } from "@/lib/trips";
import type { Trip } from "@/lib/types";
import { Closeup, Photo } from "./photos";
import { useReview } from "./use-review";

export function RenterMessage({ trip }: { trip: Trip }) {
  const [review, update] = useReview(trip.id);
  const [copied, setCopied] = useState("");
  const { charges, todo } = summarize(trip, review);

  if (todo.length > 0)
    return (
      <div className="rounded-lg border border-line bg-white p-6">
        <h1 className="text-xl font-semibold">This trip is not ready yet</h1>
        <p className="mb-4 mt-1 text-muted">Finish the check first, then the message will be written for you.</p>
        <Link href={`/trips/${trip.id}`} className="text-action underline">Go to the check</Link>
      </div>
    );

  const message = renterMessage(trip, charges, DEMO_NOW);
  // Findings already on the operator's list still give useful close-ups.
  const closeups = (review.look?.data.findings ?? []).filter((_, i) => ["charge", "listed"].includes(review.decisions[i]?.status));
  const own = review.sawDamage ? review.ownDamage.filter((d) => d.isNew) : [];
  const needsDash = charges.some((c) => c.kind === "mileage" || c.kind === "fuel");

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("Copied");
    } catch {
      setCopied("Could not copy. Select the text instead.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print">
        <Link href={review.closed ? "/" : `/trips/${trip.id}`} className="text-sm text-action underline">{review.closed ? "All returned cars" : "Back to the check"}</Link>
        <h1 className="mt-2 text-2xl font-semibold">Message to {trip.renter}</h1>
        <p className="mt-1 text-muted">Nothing is sent and no card is charged in this demo.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <pre className="whitespace-pre-wrap rounded-lg border border-line bg-white p-5 font-sans leading-relaxed">{message}</pre>
        {(closeups.length > 0 || own.length > 0 || needsDash) && (
          <section className="space-y-4 rounded-lg border border-line bg-white p-5">
            <h2 className="font-semibold">Photo proof</h2>
            {own.map((d, i) => (
              <div key={i}>
                <p className="mb-2">{d.label}, pickup then return</p>
                <div className="grid grid-cols-2 gap-3">
                  <Photo src={trip.photos.before[d.photo]} alt={`${d.photo} at pickup`} />
                  <Photo src={review.uploads[d.photo] ?? trip.photos.after[d.photo]} alt={`${d.photo} at return`} />
                </div>
              </div>
            ))}
            {closeups.map((f) => (
              <div key={f.part + f.box.x}>
                <p className="mb-2">{f.part.charAt(0).toUpperCase() + f.part.slice(1)}</p>
                <div className="grid grid-cols-2 gap-3">
                  <Closeup src={trip.photos.before[f.photo]} box={f.box} label="At pickup" />
                  <Closeup src={review.uploads[f.photo] ?? trip.photos.after[f.photo]} box={f.box} label="At return" />
                </div>
              </div>
            ))}
            {needsDash && (
              <div>
                <p className="mb-2">Mileage and fuel, pickup then return</p>
                <div className="grid grid-cols-2 gap-3">
                  <Photo src={trip.photos.before.dash} alt="Dashboard at pickup" />
                  <Photo src={review.uploads.dash ?? trip.photos.after.dash} alt="Dashboard at return" />
                </div>
              </div>
            )}
          </section>
        )}
      </div>
      <div className="no-print flex flex-wrap items-center gap-4">
        <button type="button" onClick={copy} className="rounded border border-action px-4 py-2.5 font-medium text-action">Copy message</button>
        <button type="button" onClick={() => window.print()} className="rounded border border-action px-4 py-2.5 font-medium text-action">Print or save as PDF</button>
        {review.closed ? <span className="font-medium text-ok">Trip closed</span> : (
          <button type="button" onClick={() => update(() => ({ closed: true }))} className="rounded bg-action px-4 py-2.5 font-medium text-white hover:bg-action-dark">Close trip</button>
        )}
        <span role="status" className="text-muted">{copied}</span>
      </div>
    </div>
  );
}
