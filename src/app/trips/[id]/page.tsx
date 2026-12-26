import { notFound } from "next/navigation";
import { TripReview } from "@/components/trip-review";
import { getTrip } from "@/lib/trips";

// The trip comes from the address, so the page is rendered when it is opened.
export const instant = false;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const trip = getTrip((await params).id);
  if (!trip) notFound();
  return <TripReview trip={trip} />;
}
