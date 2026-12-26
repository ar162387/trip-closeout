import Link from "next/link";
import { formatMoney } from "@/lib/closeout";
import type { Review } from "@/lib/review";
import type { Result } from "@/lib/store";
import type { Trip } from "@/lib/types";
import { CopyButtons } from "./copy-buttons";
import { Closeup, Photo } from "./photos";
import { card, primary } from "./ui";

export function ClosedTrip({ trip, review, result }: { trip: Trip; review: Review; result: Result }) {
  const { money, charges, message } = result;
  // Findings already on the operator's list still give useful close-ups.
  const closeups = (review.look?.data.findings ?? []).filter((_, i) => ["charge", "listed"].includes(review.decisions[i]?.status));
  const own = review.sawDamage ? review.ownDamage.filter((d) => d.isNew) : [];
  const steps = [`Send this message to ${trip.renter} with the photos.`];
  if (money.fromDepositCents > 0) steps.push(`Take ${formatMoney(money.fromDepositCents)} from the deposit hold in your payment account.`);
  if (money.releasedCents > 0) steps.push(`Release ${money.fromDepositCents > 0 ? "the other " : "the "}${formatMoney(money.releasedCents)}${money.fromDepositCents > 0 ? "" : " deposit hold"}.`);
  if (money.toInvoiceCents > 0) steps.push(`Send a payment link for ${formatMoney(money.toInvoiceCents)}.`);
  const pair = (before: string, after: string, name: string) => (
    <div className="grid grid-cols-2 gap-3"><Photo src={before} alt={`${name} at pickup`} /><Photo src={after} alt={`${name} at return`} /></div>
  );

  return (
    <div className="space-y-6">
      <div className="no-print">
        <Link href={`/cars/${trip.carId}`} className="text-sm text-action underline">{trip.car}</Link>
        <h1 className="mt-2 text-2xl font-semibold">Return closed for {trip.renter}</h1>
        <p className="mt-1 text-muted">The return photos and mileage are now this car&apos;s starting point for the next trip.</p>
      </div>
      <section className={`${card} no-print`}>
        <h2 className="text-lg font-semibold">What to do now</h2>
        <ol className="mt-2 list-inside list-decimal space-y-1">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <pre className={`${card} whitespace-pre-wrap font-sans leading-relaxed`}>{message}</pre>
          <CopyButtons message={message} />
        </div>
        <section className={`${card} space-y-4`}>
          <h2 className="font-semibold">Photos, pickup then return</h2>
          {closeups.map((f) => (
            <div key={f.part + f.box.x}>
              <p className="mb-2">{f.part.charAt(0).toUpperCase() + f.part.slice(1)}</p>
              <div className="grid grid-cols-2 gap-3">
                <Closeup src={trip.before[f.photo]} box={f.box} label="At pickup" />
                <Closeup src={review.photos[f.photo]!} box={f.box} label="At return" />
              </div>
            </div>
          ))}
          {own.map((d, i) => <div key={i}><p className="mb-2">{d.label}</p>{pair(trip.before[d.photo], review.photos[d.photo]!, d.photo)}</div>)}
          {charges.some((c) => c.kind === "mileage" || c.kind === "fuel") && <div><p className="mb-2">Mileage and fuel</p>{pair(trip.before.dash, review.photos.dash!, "Dashboard")}</div>}
          {charges.length === 0 && <>{pair(trip.before.front, review.photos.front!, "Front")}{pair(trip.before.rear, review.photos.rear!, "Rear")}</>}
        </section>
      </div>
      <Link href={`/cars/${trip.carId}`} className={`${primary} no-print`}>Back to the car</Link>
    </div>
  );
}
