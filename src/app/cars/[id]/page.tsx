import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { NAMES, Photo } from "@/components/photos";
import { StartTrip } from "@/components/start-trip";
import { card, primary, secondary } from "@/components/ui";
import { formatMoney } from "@/lib/closeout";
import { FUEL_LEVELS, formatTime, inputTime, plural } from "@/lib/format";
import { getCar, tripsForCar } from "@/lib/store";
import { ANGLES } from "@/lib/types";

export const instant = false;

export default async function CarPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const car = getCar(Number((await params).id));
  if (!car) notFound();
  const trips = tripsForCar(car.id);
  const open = trips.find((t) => !t.closedAt);
  const past = trips.filter((t) => t.closedAt);
  const now = new Date();
  const p = car.pricing;
  const prices = [
    ["Per day", formatMoney(p.dailyCents)],
    ["Miles included", `${plural(p.milesPerDay, "mile")} a day`],
    ["Extra mile", formatMoney(p.extraMileCents)],
    ["Missing fuel", `${formatMoney(p.fuelEighthCents)} per eighth of a tank`],
    ["Late return", `${formatMoney(p.lateHourCents)} an hour after ${p.lateGraceMinutes} minutes`],
    ["Deposit hold", formatMoney(p.holdCents)],
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className="text-sm text-action underline">Your cars</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-semibold">{car.name}</h1><p className="text-muted">{car.plate}</p></div>
          <Link href={`/cars/${car.id}/edit`} className={secondary}>Edit car and prices</Link>
        </div>
      </div>

      {open ? (
        <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
          <p><b className="font-semibold">{open.trip.renter}</b> {open.trip.returnedAt ? "returned this car. The return is not settled yet." : `has this car until ${formatTime(open.trip.dueAt)}.`}</p>
          <Link href={`/trips/${open.trip.id}`} className={primary}>Check return</Link>
        </section>
      ) : (
        <StartTrip key={trips.length} car={car} start={inputTime(now)} due={inputTime(new Date(now.getTime() + 3 * 86_400_000))} />
      )}

      <section className={card}>
        <h2 className="text-lg font-semibold">Condition now</h2>
        <p className="text-muted">{car.odometer.toLocaleString("en-US")} miles, fuel {FUEL_LEVELS[car.fuelEighths].toLowerCase()}. The next return is compared with these photos.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {ANGLES.map((a) => <figure key={a}><Photo src={car.photos[a]} alt={`${NAMES[a]} of ${car.name}`} /><figcaption className="mt-1 text-sm text-muted">{NAMES[a]}</figcaption></figure>)}
        </div>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Prices</h2>
        <dl className="mt-3 grid gap-x-10 gap-y-2 sm:grid-cols-2">
          {prices.map(([name, value]) => <div key={name} className="flex justify-between gap-4 border-b border-line pb-2"><dt className="text-muted">{name}</dt><dd className="text-right">{value}</dd></div>)}
        </dl>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold">Past trips</h2>
        {past.length === 0 ? <p className="mt-1 text-muted">Closed returns will be listed here.</p> : (
          <ul className="mt-2 divide-y divide-line">
            {past.map(({ trip, result, closedAt }) => (
              <li key={trip.id}><Link href={`/trips/${trip.id}`} className="flex flex-wrap justify-between gap-x-4 py-3 hover:bg-page">
                <span><b className="font-medium">{trip.renter}</b> <span className="text-muted">T-{trip.id}, closed {formatTime(closedAt!)}</span></span>
                <span className="tabular-nums">{result!.charges.length > 0 ? `${formatMoney(result!.money.totalCents)} extra` : "No extra charges"}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
