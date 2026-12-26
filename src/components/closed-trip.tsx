import Link from "next/link";
import { formatMoney } from "@/lib/closeout";
import type { Review } from "@/lib/review";
import type { Result } from "@/lib/store";
import type { Trip } from "@/lib/types";
import { CopyButtons } from "./copy-buttons";
import { PageTitle, Plate } from "./parts";
import { Closeup, Photo } from "./photos";
import { card, secondary } from "./ui";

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
    <div className="grid grid-cols-2 gap-3"><Photo src={before} alt={`${name} at pickup`} whole /><Photo src={after} alt={`${name} at return`} whole /></div>
  );

  return (
    <>
      <div className="no-print">
        <PageTitle back={{ href: `/cars/${trip.carId}`, name: trip.car }} title={`Return closed for ${trip.renter}`}
          side={<Link href={`/cars/${trip.carId}`} className={secondary}>Back to the car</Link>}>
          <Plate>{trip.plate}</Plate>
          <span>Trip T-{trip.id}</span>
          <span>The return photos and mileage are now this car&apos;s starting point for the next trip.</span>
        </PageTitle>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <section className={`${card} no-print`}>
            <div className="flex items-baseline justify-between gap-4 border-b border-line pb-4">
              <h2 className="font-semibold">{charges.length > 0 ? "Total to charge" : "Nothing to charge"}</h2>
              <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(money.totalCents)}</p>
            </div>
            <h3 className="mt-4 font-semibold">What to do now</h3>
            <ol className="mt-3 space-y-3">
              {steps.map((s, i) => (
                <li key={s} className="flex gap-3"><span className="grid size-6 shrink-0 place-content-center rounded-full bg-action-soft text-sm font-semibold text-action-dark">{i + 1}</span>{s}</li>
              ))}
            </ol>
          </section>
          <section className={card}>
            <h2 className="mb-3 font-semibold no-print">Message to {trip.renter}</h2>
            <pre className="mb-5 whitespace-pre-wrap rounded-md bg-page p-4 font-sans leading-relaxed">{message}</pre>
            <CopyButtons message={message} />
          </section>
        </div>
        <section className={`${card} space-y-5`}>
          <h2 className="font-semibold">Photos, pickup then return</h2>
          {closeups.map((f) => (
            <div key={f.part + f.box.x}>
              <h3 className="mb-2 font-medium">{f.part.charAt(0).toUpperCase() + f.part.slice(1)}</h3>
              <div className="grid grid-cols-2 gap-3">
                <Closeup src={trip.before[f.photo]} box={f.box} label="At pickup" />
                <Closeup src={review.photos[f.photo]!} box={f.box} label="At return" />
              </div>
            </div>
          ))}
          {own.map((d, i) => <div key={i}><h3 className="mb-2 font-medium">{d.label}</h3>{pair(trip.before[d.photo], review.photos[d.photo]!, d.photo)}</div>)}
          {charges.some((c) => c.kind === "mileage" || c.kind === "fuel") && <div><h3 className="mb-2 font-medium">Mileage and fuel</h3>{pair(trip.before.dash, review.photos.dash!, "Dashboard")}</div>}
          {charges.length === 0 && <>{pair(trip.before.front, review.photos.front!, "Front")}{pair(trip.before.rear, review.photos.rear!, "Rear")}</>}
        </section>
      </div>
    </>
  );
}
