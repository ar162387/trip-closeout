import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ClosedTrip } from "@/components/closed-trip";
import { TripReview } from "@/components/trip-review";
import { getTrip } from "@/lib/store";

export const instant = false;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const record = getTrip(Number((await params).id));
  if (!record) notFound();
  const now = new Date().toISOString();
  return record.result ? <ClosedTrip trip={record.trip} review={record.review} result={record.result} /> : <TripReview trip={record.trip} saved={record.review} now={now} />;
}
