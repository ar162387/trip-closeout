"use client";
import { newDamage, type OwnDamage, type Review } from "@/lib/review";
import type { Trip } from "@/lib/types";
import { PhotoPair } from "./photo-pair";
import { card, field } from "./ui";

interface Props {
  trip: Trip;
  live: boolean;
  busy: boolean;
  review: Review;
  update: (patch: (r: Review) => Partial<Review>) => void;
}

export function OwnCheck({ trip, live, busy, review, update }: Props) {
  const change = (i: number, patch: Partial<OwnDamage>) =>
    update((r) => ({ ownDamage: r.ownDamage.map((d, n) => (n === i ? { ...d, ...patch } : d)) }));
  const answer = (sawDamage: boolean) =>
    update((r) => ({ sawDamage, ownDamage: sawDamage && r.ownDamage.length === 0 ? [newDamage] : r.ownDamage }));
  const choice = (on: boolean) =>
    `flex cursor-pointer items-center gap-2 rounded border px-4 py-2.5 font-medium ${on ? "border-action bg-page" : "border-line"}`;

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold">1. You have looked at the car. Any damage?</h2>
      <fieldset className="mt-3 flex flex-wrap gap-3">
        <legend className="sr-only">Did you see any damage?</legend>
        <label className={choice(review.sawDamage === false)}><input type="radio" name="saw" checked={review.sawDamage === false} onChange={() => answer(false)} />No damage</label>
        <label className={choice(review.sawDamage === true)}><input type="radio" name="saw" checked={review.sawDamage === true} onChange={() => answer(true)} />Yes, I saw damage</label>
      </fieldset>

      {review.sawDamage && (
        <>
          {review.ownDamage.map((d, i) => (
            <div key={i} className="mt-5 space-y-4 border-t border-line pt-5">
              <div className="flex flex-wrap items-end gap-3">
                <label><span className="mb-1 block text-sm">Which side?</span>
                  <select value={d.photo} onChange={(e) => change(i, { photo: e.target.value as OwnDamage["photo"], isNew: null })} className={`${field} w-28`}>
                    <option value="front">Front</option><option value="rear">Rear</option>
                  </select></label>
                <label className="min-w-48 grow"><span className="mb-1 block text-sm">What did you see?</span>
                  <input value={d.label} maxLength={80} placeholder="Scratch on rear bumper" onChange={(e) => change(i, { label: e.target.value })} className={`${field} w-full`} /></label>
                <button type="button" onClick={() => update((r) => ({ ownDamage: r.ownDamage.filter((_, n) => n !== i) }))} className="py-2 text-action underline">Remove</button>
              </div>
              <PhotoPair trip={trip} angle={d.photo} review={review} update={update} canReplace={live && !busy} />
              <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <legend className="mb-2 font-medium">Can you see it in the pickup photo?</legend>
                <label className="flex items-center gap-2"><input type="radio" name={`new${i}`} checked={d.isNew === true} onChange={() => change(i, { isNew: true })} />No, it is new</label>
                <label className="flex items-center gap-2"><input type="radio" name={`new${i}`} checked={d.isNew === false} onChange={() => change(i, { isNew: false })} />Yes, it was already there</label>
                {d.isNew && (
                  <label className="flex items-center gap-2">Repair cost from your estimate, $
                    <input inputMode="decimal" value={d.amount} onChange={(e) => change(i, { amount: e.target.value })} className={`${field} w-28`} /></label>
                )}
              </fieldset>
            </div>
          ))}
          <button type="button" onClick={() => update((r) => ({ ownDamage: [...r.ownDamage, newDamage] }))} className="mt-4 text-action underline">Add {review.ownDamage.length ? "more " : ""}damage</button>
        </>
      )}
    </section>
  );
}
