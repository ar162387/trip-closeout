"use client";
import { formatTime } from "@/lib/format";
import type { Decision, Review } from "@/lib/review";
import type { Trip } from "@/lib/types";
import { PhotoPair } from "./photo-pair";
import { Closeup } from "./photos";
import { card, field, secondary } from "./ui";

interface Props {
  trip: Trip;
  live: boolean;
  running: boolean;
  busy: boolean;
  error: string;
  review: Review;
  update: (patch: (r: Review) => Partial<Review>) => void;
  onAsk: () => void;
}

export function SecondLook({ trip, live, running, busy, error, review, update, onAsk }: Props) {
  const { look } = review;
  const findings = look?.data.findings ?? [];
  const hasOwn = Boolean(review.sawDamage) && review.ownDamage.length > 0;
  const decide = (i: number, patch: Partial<Decision>) =>
    update((r) => ({ decisions: { ...r.decisions, [i]: { ...(r.decisions[i] ?? { status: "charge", amount: "" }), ...patch } } }));

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">Optional: a second look by AI</h2>
      <p className="mt-1 text-muted">Claude compares the front and rear photos in case you missed something. You can skip this.</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={onAsk} disabled={busy} className={secondary}>{running ? "Looking..." : look ? "Ask again" : "Ask AI for a second look"}</button>
        <p role="status" className="text-sm text-muted">
          {running ? (live ? "This usually takes 10 to 20 seconds." : "") : look ? (look.source === "live" ? "Checked live by Claude." : `Saved result from a real Claude check on ${formatTime(look.ranAt)}.`) : live ? "" : "Shows a saved result. Use Connect AI at the top to run it live."}
        </p>
      </div>
      {error && <p role="alert" className="mt-3 rounded bg-stop-soft px-3 py-2 text-stop">{error}</p>}

      {look && findings.length === 0 && <p className="mt-4 rounded bg-page p-3">Claude found no new damage in these two photos. Your own check still comes first.</p>}
      {findings.map((f, i) => {
        const decision = review.decisions[i];
        return (
          <div key={i} className="mt-5 border-t border-line pt-5">
            <h3 className="font-semibold">{i + 1}. {f.part.charAt(0).toUpperCase() + f.part.slice(1)}</h3>
            <p>{f.description} <span className="text-muted">Claude&apos;s confidence: {f.confidence}.</span></p>
            <div className="my-3 grid grid-cols-2 gap-3">
              <Closeup src={trip.photos.before[f.photo]} box={f.box} label="At pickup" />
              <Closeup src={review.uploads[f.photo] ?? trip.photos.after[f.photo]} box={f.box} label="At return" />
            </div>
            <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <legend className="sr-only">Decision for {f.part}</legend>
              {hasOwn && <label className="flex items-center gap-2"><input type="radio" name={`f${i}`} checked={decision?.status === "listed"} onChange={() => decide(i, { status: "listed" })} />Already on my list</label>}
              <label className="flex items-center gap-2"><input type="radio" name={`f${i}`} checked={decision?.status === "charge"} onChange={() => decide(i, { status: "charge" })} />{hasOwn ? "Different damage, charge for it" : "I missed it, charge for it"}</label>
              <label className="flex items-center gap-2"><input type="radio" name={`f${i}`} checked={decision?.status === "skip"} onChange={() => decide(i, { status: "skip" })} />Do not charge</label>
              {decision?.status === "charge" && (
                <label className="flex items-center gap-2">Repair cost from your estimate, $
                  <input inputMode="decimal" value={decision.amount} onChange={(e) => decide(i, { amount: e.target.value })} className={`${field} w-28`} /></label>
              )}
            </fieldset>
          </div>
        );
      })}
      {look && look.data.alreadyThere.length > 0 && (
        <div className="mt-5 rounded bg-page p-3">
          <p className="font-medium">Already there at pickup, not charged</p>
          <ul className="list-inside list-disc text-muted">{look.data.alreadyThere.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
      <details className="mt-4">
        <summary className="cursor-pointer text-action underline">Show the photos</summary>
        <div className="mt-3 space-y-4">
          {(["front", "rear"] as const).map((angle) => <PhotoPair key={angle} trip={trip} angle={angle} review={review} update={update} canReplace={live && !busy} findings={findings} />)}
        </div>
      </details>
    </section>
  );
}
