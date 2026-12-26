import { formatMoney, holdStatus } from "@/lib/closeout";
import type { Trip } from "@/lib/types";
import { Icon } from "./icon";

const tone = { safe: "bg-ok-soft text-ok", urgent: "bg-urgent-soft text-urgent", expired: "bg-stop-soft text-stop" };

export function HoldBadge({ trip, now }: { trip: Trip; now: Date }) {
  const hold = holdStatus(trip, now);
  const amount = formatMoney(trip.deposit.holdCents).replace(".00", "");
  const text = hold.state === "expired" ? `${amount} deposit hold expired` : `${amount} deposit, ${hold.left} left to use it`;
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium ${tone[hold.state]}`}><Icon name={hold.state === "expired" ? "warning" : "clock"} />{text}</span>;
}
