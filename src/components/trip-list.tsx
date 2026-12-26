"use client";
import Link from "next/link";
import { formatMoney, holdStatus } from "@/lib/closeout";
import { formatTime } from "@/lib/format";
import { DEMO_NOW, TRIPS } from "@/lib/trips";
import { HoldBadge } from "./hold-badge";
import { resetReviews, useReviews } from "./use-review";

export function TripList() {
  const reviews = useReviews();
  // Holds about to run out come first. Expired ones cannot be saved, so they go last.
  const rank = (ms: number) => (ms === 0 ? Infinity : ms);
  const trips = [...TRIPS].sort((a, b) => rank(holdStatus(a, DEMO_NOW).msLeft) - rank(holdStatus(b, DEMO_NOW).msLeft));
  return (
    <>
      <ul className="divide-y divide-line rounded-lg border border-line bg-white">
        {trips.map((trip) => {
          const review = reviews[trip.id];
          return (
            <li key={trip.id}>
              <Link href={`/trips/${trip.id}`} className="grid gap-3 p-4 hover:bg-page sm:grid-cols-[1fr_auto_8rem] sm:items-center sm:gap-6">
                <div>
                  <p className="font-semibold">{trip.renter}, {trip.car}</p>
                  <p className="text-sm text-muted">{trip.id}, returned {formatTime(trip.returnedAt)}</p>
                </div>
                <div className="flex items-center gap-3 sm:justify-end">
                  {!review?.closed && <HoldBadge trip={trip} />}
                  <span className="text-sm text-muted">{formatMoney(trip.deposit.holdCents)} deposit</span>
                </div>
                <span className={`font-medium sm:text-right ${review?.closed ? "text-ok" : "text-action"}`}>
                  {review?.closed ? "Closed" : review ? "Continue" : "Start check"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {Object.keys(reviews).length > 0 && (
        <button type="button" onClick={resetReviews} className="mt-4 text-sm text-muted underline">Reset the demo</button>
      )}
    </>
  );
}
