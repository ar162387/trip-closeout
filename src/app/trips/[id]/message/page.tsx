import { notFound } from "next/navigation";
import { RenterMessage } from "@/components/renter-message";
import { getTrip } from "@/lib/trips";

// Rendered per request, so the live or saved setting is read when the page opens.
export const instant = false;

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const trip = getTrip((await params).id);
  if (!trip) notFound();
  return <RenterMessage trip={trip} />;
}
