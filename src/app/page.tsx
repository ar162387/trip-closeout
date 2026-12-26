import Link from "next/link";
import { connection } from "next/server";
import { HoldBadge } from "@/components/hold-badge";
import { Photo } from "@/components/photos";
import { primary } from "@/components/ui";
import { formatMoney, holdStatus } from "@/lib/closeout";
import { formatTime } from "@/lib/format";
import { listCars, listOpenTrips } from "@/lib/store";

export const instant = false;

export default async function Fleet() {
  await connection();
  const now = new Date();
  const open = new Map(listOpenTrips().map(({ trip }) => [trip.carId, trip]));
  // Deposits about to run out come first, then expired ones, then cars that are free.
  const rank = (carId: number) => {
    const trip = open.get(carId);
    return !trip ? Infinity : holdStatus(trip, now).msLeft || Number.MAX_SAFE_INTEGER;
  };
  const cars = listCars().sort((a, b) => (rank(a.id) === rank(b.id) ? a.id - b.id : rank(a.id) - rank(b.id)));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Your cars</h1>
        <Link href="/cars/new" className={primary}>Add a car</Link>
      </div>
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {cars.map((car) => {
          const trip = open.get(car.id);
          const { pricing } = car;
          return (
            <li key={car.id} className="grid grid-cols-[7rem_1fr] gap-4 p-4 sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-6">
              <Link href={`/cars/${car.id}`} aria-label={`${car.name}, ${car.plate}`}><Photo src={car.photos.front} alt="" /></Link>
              <div>
                <Link href={`/cars/${car.id}`} className="font-semibold hover:underline">{car.name}</Link>
                <p className="text-sm text-muted">{car.plate}, {car.odometer.toLocaleString("en-US")} miles</p>
                <p className="text-sm text-muted">{formatMoney(pricing.dailyCents)} a day, {pricing.milesPerDay} miles included, {formatMoney(pricing.extraMileCents)} per extra mile</p>
                {trip && <p className="mt-1">{trip.renter} {trip.returnedAt ? `returned it ${formatTime(trip.returnedAt)}` : `has it until ${formatTime(trip.dueAt)}`}</p>}
              </div>
              <div className="col-span-2 flex flex-wrap items-center gap-3 sm:col-span-1 sm:flex-col sm:items-end">
                {trip ? <HoldBadge trip={trip} now={now} /> : <span className="rounded bg-ok-soft px-2 py-1 text-sm font-medium text-ok">Ready to rent</span>}
                <Link href={trip ? `/trips/${trip.id}` : `/cars/${car.id}`} className="font-medium text-action underline">{trip ? "Check return" : "Start a trip"}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
