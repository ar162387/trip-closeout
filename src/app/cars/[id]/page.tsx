import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { HoldBadge } from "@/components/hold-badge";
import { Icon } from "@/components/icon";
import { PageTitle, Plate } from "@/components/parts";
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
    <>
      <PageTitle back={{ href: "/", name: "Your cars" }} title={car.name} side={<Link href={`/cars/${car.id}/edit`} className={secondary}><Icon name="edit" />Edit car and prices</Link>}>
        <Plate>{car.plate}</Plate>
        <span>{plural(car.odometer, "mile")}</span>
        <span>Fuel {FUEL_LEVELS[car.fuelEighths].toLowerCase()}</span>
      </PageTitle>
      <div className="space-y-6">
        {open ? (
          <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
            <div>
              <h2 className="text-lg font-semibold">{open.trip.renter} {open.trip.returnedAt ? "returned this car" : "has this car"}</h2>
              <p className="mt-1 text-muted">{open.trip.returnedAt ? "The return is not settled yet." : `Due ${formatTime(open.trip.dueAt)}`}</p>
            </div>
            <div className="flex flex-wrap items-center gap-4"><HoldBadge trip={open.trip} now={now} /><Link href={`/trips/${open.trip.id}`} className={primary}>Check return</Link></div>
          </section>
        ) : (
          <StartTrip key={trips.length} car={car} start={inputTime(now)} due={inputTime(new Date(now.getTime() + 3 * 86_400_000))} />
        )}

        <section className={card}>
          <h2 className="text-lg font-semibold">Condition now</h2>
          <p className="mt-1 text-muted">The next return is compared with these photos.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {ANGLES.map((a) => <figure key={a}><Photo src={car.photos[a]} alt={`${NAMES[a]} of ${car.name}`} whole /><figcaption className="mt-1.5 text-sm text-muted">{NAMES[a]}</figcaption></figure>)}
          </div>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className={card}>
            <h2 className="mb-2 text-lg font-semibold">Prices</h2>
            <dl className="divide-y divide-line">
              {prices.map(([name, value]) => <div key={name} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{name}</dt><dd className="text-right font-medium tabular-nums">{value}</dd></div>)}
            </dl>
          </section>
          <section className={card}>
            <h2 className="mb-2 text-lg font-semibold">Past trips</h2>
            {past.length === 0 ? <p className="text-muted">Closed returns will be listed here.</p> : (
              <ul className="divide-y divide-line">
                {past.map(({ trip, result, closedAt }) => (
                  <li key={trip.id}><Link href={`/trips/${trip.id}`} className="-mx-2 flex items-center justify-between gap-4 rounded-md px-2 py-3 hover:bg-page">
                    <span><span className="block font-medium">{trip.renter}</span><span className="text-sm text-muted">T-{trip.id}, closed {formatTime(closedAt!)}</span></span>
                    <span className="text-right font-medium tabular-nums">{result!.charges.length > 0 ? `${formatMoney(result!.money.totalCents)} extra` : "No extra charges"}</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
