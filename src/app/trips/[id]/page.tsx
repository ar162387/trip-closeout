import { notFound } from "next/navigation";
import { TripReview } from "@/components/trip-review";
import { getTrip } from "@/lib/trips";

// Rendered per request, so the live or saved setting is read when the page opens.
export const instant = false;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const trip = getTrip((await params).id);
  if (!trip) notFound();
  return <TripReview trip={trip} live={process.env.LIVE_AI === "1"} />;
}
