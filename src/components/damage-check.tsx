"use client";
import { newDamage, type Decision, type OwnDamage, type Review } from "@/lib/review";
import type { Trip } from "@/lib/types";
import { Icon } from "./icon";
import { Closeup, NAMES, Photo } from "./photos";
import { StepTitle } from "./parts";
import { alert, card, choice, field, label, link } from "./ui";

interface Props {
  trip: Trip;
  done: boolean;
  review: Review;
  update: (patch: (r: Review) => Partial<Review>) => void;
}
const cost = (value: string, set: (amount: string) => void) => (
  <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">Repair cost from your estimate, $
    <input inputMode="decimal" maxLength={12} value={value} onChange={(e) => set(e.target.value)} className={`${field} w-28 text-base font-normal`} /></label>
);

export function DamageCheck({ trip, review, update, done }: Props) {
  const { look } = review;
  const findings = look?.data.findings ?? [];
  const hasOwn = Boolean(review.sawDamage) && review.ownDamage.length > 0;
  const change = (i: number, patch: Partial<OwnDamage>) => update((r) => ({ ownDamage: r.ownDamage.map((d, n) => (n === i ? { ...d, ...patch } : d)) }));
  const decide = (i: number, patch: Partial<Decision>) =>
    update((r) => ({ decisions: { ...r.decisions, [i]: { ...(r.decisions[i] ?? { status: "charge", amount: "" }), ...patch } } }));
  const answer = (sawDamage: boolean) => update((r) => ({ sawDamage, ownDamage: sawDamage && r.ownDamage.length === 0 ? [newDamage] : r.ownDamage }));

  return (
    <section className={card}>
      <StepTitle number={2} done={done} title="Damage" />

      {look?.data.sameCar === false && <p role="alert" className={`${alert} mb-4`}>These return photos look like a different car. Check that you added the right ones.</p>}
      {look?.data.sameCar && findings.length === 0 && <p className="mb-5 rounded-md bg-ok-soft px-4 py-3 font-medium text-ok">Claude found no new damage in these photos.</p>}
      {findings.map((f, i) => {
        const decision = review.decisions[i];
        return (
          <div key={i} className="mb-5 rounded-lg border border-line p-4 sm:p-5">
            <h3 className="flex items-start gap-2 font-semibold"><Icon name="warning" className="mt-1 size-4 text-urgent" />New: {f.part}</h3>
            <p className="mt-1">{f.description} <span className="text-muted">Claude&apos;s confidence: {f.confidence}.</span></p>
            <div className="my-4 grid grid-cols-2 gap-3">
              <Closeup src={trip.before[f.photo]} box={f.box} label="At pickup" />
              {review.photos[f.photo] && <Closeup src={review.photos[f.photo]!} box={f.box} label="At return" />}
            </div>
            <fieldset className="flex flex-wrap items-center gap-3">
              <legend className="sr-only">Decision for {f.part}</legend>
              <label className={choice}><input type="radio" name={`f${i}`} checked={decision?.status === "charge"} onChange={() => decide(i, { status: "charge" })} />Charge for it</label>
              {hasOwn && <label className={choice}><input type="radio" name={`f${i}`} checked={decision?.status === "listed"} onChange={() => decide(i, { status: "listed" })} />Already on my list</label>}
              <label className={choice}><input type="radio" name={`f${i}`} checked={decision?.status === "skip"} onChange={() => decide(i, { status: "skip" })} />Do not charge</label>
              {decision?.status === "charge" && cost(decision.amount, (amount) => decide(i, { amount }))}
            </fieldset>
          </div>
        );
      })}
      {look && look.data.alreadyThere.length > 0 && (
        <div className="mb-5 rounded-md bg-page px-4 py-3">
          <p className="font-medium">Already there at pickup, not charged</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{look.data.alreadyThere.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}

      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-2.5 font-medium">{look ? "Did you see any other damage on the car?" : "Did you see any damage on the car?"}</legend>
        <label className={choice}><input type="radio" name="saw" checked={review.sawDamage === false} onChange={() => answer(false)} />{look ? "No other damage" : "No damage"}</label>
        <label className={choice}><input type="radio" name="saw" checked={review.sawDamage === true} onChange={() => answer(true)} />Yes, I saw damage</label>
      </fieldset>

      {review.sawDamage && (
        <>
          {review.ownDamage.map((d, i) => (
            <div key={i} className="mt-5 space-y-4 border-t border-line pt-5">
              <div className="flex flex-wrap items-end gap-3">
                <label><span className={label}>Which photo?</span>
                  <select value={d.photo} onChange={(e) => change(i, { photo: e.target.value as OwnDamage["photo"], isNew: null })} className={`${field} w-28`}>
                    <option value="front">Front</option><option value="rear">Rear</option>
                  </select></label>
                <label className="min-w-48 grow"><span className={label}>What did you see?</span>
                  <input value={d.label} maxLength={80} placeholder="Scratch on rear bumper" onChange={(e) => change(i, { label: e.target.value })} className={`${field} w-full`} /></label>
                <button type="button" onClick={() => update((r) => ({ ownDamage: r.ownDamage.filter((_, n) => n !== i) }))} className={`${link} min-h-11`}>Remove</button>
              </div>
              <div className="grid grid-cols-2 items-start gap-3">
                <figure><Photo src={trip.before[d.photo]} alt={`${NAMES[d.photo]} at pickup`} whole /><figcaption className="mt-1.5 text-sm text-muted">At pickup</figcaption></figure>
                {review.photos[d.photo] && <figure><Photo src={review.photos[d.photo]!} alt={`${NAMES[d.photo]} at return`} whole /><figcaption className="mt-1.5 text-sm text-muted">At return</figcaption></figure>}
              </div>
              <fieldset className="flex flex-wrap items-center gap-3">
                <legend className="mb-2.5 font-medium">Can you see it in the pickup photo?</legend>
                <label className={choice}><input type="radio" name={`new${i}`} checked={d.isNew === true} onChange={() => change(i, { isNew: true })} />No, it is new</label>
                <label className={choice}><input type="radio" name={`new${i}`} checked={d.isNew === false} onChange={() => change(i, { isNew: false })} />Yes, it was already there</label>
                {d.isNew && cost(d.amount, (amount) => change(i, { amount }))}
              </fieldset>
            </div>
          ))}
          <button type="button" onClick={() => update((r) => ({ ownDamage: [...r.ownDamage, newDamage] }))} className={`${link} mt-4 min-h-11`}>Add {review.ownDamage.length ? "more " : ""}damage</button>
        </>
      )}
    </section>
  );
}
