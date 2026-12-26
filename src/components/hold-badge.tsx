import { holdStatus } from "@/lib/closeout";
import { DEMO_NOW } from "@/lib/trips";
import type { Trip } from "@/lib/types";

const tone = { safe: "bg-ok-soft text-ok", urgent: "bg-urgent-soft text-urgent", expired: "bg-stop-soft text-stop" };

export function HoldBadge({ trip }: { trip: Trip }) {
  const hold = holdStatus(trip, DEMO_NOW);
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-1 text-sm font-medium ${tone[hold.state]}`}>{hold.text}</span>;
}
