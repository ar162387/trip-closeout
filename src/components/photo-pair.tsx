"use client";
import { useState } from "react";
import type { Look } from "@/lib/analysis";
import type { Review } from "@/lib/review";
import type { Angle, Trip } from "@/lib/types";
import { Photo } from "./photos";

export const NAMES: Record<Angle, string> = { front: "Front", rear: "Rear", dash: "Dashboard" };

async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

interface Props {
  trip: Trip;
  angle: Angle;
  review: Review;
  update: (patch: (r: Review) => Partial<Review>) => void;
  canReplace: boolean;
  findings?: Look["findings"];
}

/** Pickup and return photos of the same side. */
export function PhotoPair({ trip, angle, review, update, canReplace, findings = [] }: Props) {
  const [error, setError] = useState("");

  async function replace(file?: File) {
    if (!file) return;
    try {
      const photo = await shrink(file);
      setError("");
      // Answers based on the old photo are out of date.
      update((r) => ({
        uploads: { ...r.uploads, [angle]: photo },
        ...(angle === "dash" ? { dash: undefined, odometer: "", fuelEighths: null } : { look: undefined, decisions: {} }),
      }));
    } catch {
      setError("That file is not a photo we can read. Use a JPG, PNG or WebP.");
    }
  }

  return (
    <div>
      <div className="mb-1 grid grid-cols-2 gap-3 text-sm">
        <span><b className="font-semibold">{NAMES[angle]}</b> at pickup</span>
        <span className="flex flex-wrap justify-between gap-x-3">
          <span>At return</span>
          {canReplace && (
            <label className="cursor-pointer text-action underline focus-within:outline-3 focus-within:outline-action">
              Use my photo
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Use my own return photo, ${NAMES[angle]}`}
                onChange={(e) => { void replace(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
        </span>
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <Photo src={trip.photos.before[angle]} alt={`${NAMES[angle]} at pickup`} />
        <Photo src={review.uploads[angle] ?? trip.photos.after[angle]} alt={`${NAMES[angle]} at return`}
          boxes={findings.flatMap((f, i) => (f.photo === angle ? [{ box: f.box, number: i + 1 }] : []))} />
      </div>
      {error && <p role="alert" className="mt-2 text-stop">{error}</p>}
    </div>
  );
}
