import { formatMoney, holdStatus } from "@/lib/closeout";
import { DEMO_NOW } from "@/lib/trips";
import type { Trip } from "@/lib/types";

const tone = { safe: "bg-ok-soft text-ok", urgent: "bg-urgent-soft text-urgent", expired: "bg-stop-soft text-stop" };

export function HoldBadge({ trip, withAmount = false }: { trip: Trip; withAmount?: boolean }) {
  const hold = holdStatus(trip, DEMO_NOW);
  const amount = formatMoney(trip.deposit.holdCents).replace(".00", "");
  const text = !withAmount ? hold.text : hold.state === "expired" ? `${amount} deposit hold expired` : `${amount} deposit, ${hold.left} left to use it`;
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-1 text-sm font-medium ${tone[hold.state]}`}>{text}</span>;
}
