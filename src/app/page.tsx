import Link from "next/link";
import { connection } from "next/server";
import { HoldBadge } from "@/components/hold-badge";
import { Icon } from "@/components/icon";
import { PageTitle, Plate } from "@/components/parts";
import { Photo } from "@/components/photos";
import { primary, secondary } from "@/components/ui";
import { formatMoney, holdStatus } from "@/lib/closeout";
import { formatTime, plural } from "@/lib/format";
import { listCars, listOpenTrips } from "@/lib/store";
import type { Car, Trip } from "@/lib/types";

export const instant = false;

function Row({ car, trip, now }: { car: Car; trip?: Trip; now: Date }) {
  const late = trip && !trip.returnedAt && Date.parse(trip.dueAt) < now.getTime();
  return (
    <li className="grid grid-cols-[6.5rem_1fr] items-center gap-x-4 gap-y-4 p-4 sm:grid-cols-[9rem_1fr_auto] sm:gap-x-6 sm:px-5 lg:grid-cols-[9rem_1fr_1fr_17rem_9rem]">
      <Link href={`/cars/${car.id}`} aria-label={`${car.name}, ${car.plate}`} className="self-start sm:self-center"><Photo src={car.photos.front} alt="" /></Link>
      <div className="min-w-0">
        <Link href={`/cars/${car.id}`} className="text-[1.0625rem] font-semibold hover:underline">{car.name}</Link>
        <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted"><Plate>{car.plate}</Plate>{plural(car.odometer, "mile")}</p>
        <p className="mt-1 text-sm text-muted">{formatMoney(car.pricing.dailyCents)} a day</p>
      </div>
      <div className="col-span-2 sm:col-start-2 sm:col-span-1 sm:row-start-2 lg:col-start-3 lg:row-start-1">
        {trip ? (
          <>
            <p className="font-medium">{trip.renter}</p>
            <p className={`text-sm lg:whitespace-nowrap ${late ? "font-medium text-stop" : "text-muted"}`}>{trip.returnedAt ? `Returned ${formatTime(trip.returnedAt)}` : `${late ? "Was due" : "Due"} ${formatTime(trip.dueAt)}`}</p>
          </>
        ) : <p className="text-sm text-muted">{formatMoney(car.pricing.holdCents)} deposit hold</p>}
      </div>
      <div className="col-span-2 sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:text-right lg:col-start-4">{trip && <HoldBadge trip={trip} now={now} />}</div>
      <Link href={trip ? `/trips/${trip.id}` : `/cars/${car.id}`} aria-label={`${trip ? "Check return" : "Start a trip"}, ${car.name}`} className={`${trip ? primary : secondary} col-span-2 sm:col-span-1 sm:col-start-3 sm:row-start-2 lg:col-start-5 lg:row-start-1`}>{trip ? "Check return" : "Start a trip"}</Link>
    </li>
  );
}

export default async function Fleet() {
  await connection();
  const now = new Date();
  const trips = new Map(listOpenTrips().map(({ trip }) => [trip.carId, trip]));
  const cars = listCars();
  // Deposits about to run out come first, then expired ones.
  const urgency = (car: Car) => holdStatus(trips.get(car.id)!, now).msLeft || Number.MAX_SAFE_INTEGER;
  const groups = [
    { name: "Out on trips", cars: cars.filter((c) => trips.has(c.id)).sort((a, b) => urgency(a) - urgency(b)), empty: "No cars are out right now." },
    { name: "Ready to rent", cars: cars.filter((c) => !trips.has(c.id)), empty: "Every car is out on a trip." },
  ];

  return (
    <>
      <PageTitle title="Your cars" side={<Link href="/cars/new" className={secondary}><Icon name="plus" />Add a car</Link>}>
        <p>Check each return before its deposit hold runs out.</p>
      </PageTitle>
      <div className="space-y-9">
        {groups.map((group) => (
          <section key={group.name}>
            <h2 className="mb-3 font-semibold">{group.name} <span className="font-normal text-muted">{group.cars.length}</span></h2>
            {group.cars.length === 0 ? <p className="rounded-xl border border-dashed border-field p-5 text-muted">{group.empty}</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line bg-white shadow-card">
                {group.cars.map((car) => <Row key={car.id} car={car} trip={trips.get(car.id)} now={now} />)}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
