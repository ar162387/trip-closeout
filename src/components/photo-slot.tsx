"use client";
import { useState } from "react";
import { Photo } from "./photos";

interface Props {
  label: string;
  photo?: string;
  disabled?: boolean;
  onPhoto: (id: string) => void;
}

/** Shows a stored photo and lets the operator add or replace it. */
export function PhotoSlot({ label, photo, disabled = false, onPhoto }: Props) {
  const [state, setState] = useState<{ saving: boolean; error: string }>({ saving: false, error: "" });
  const off = disabled || state.saving;

  async function upload(file?: File) {
    if (!file) return;
    setState({ saving: true, error: "" });
    try {
      const form = new FormData();
      form.append("photo", file);
      const response = await fetch("/api/photos", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) return setState({ saving: false, error: body.error });
      setState({ saving: false, error: "" });
      onPhoto(body.id);
    } catch {
      setState({ saving: false, error: "The photo could not be saved. Try again." });
    }
  }

  return (
    <div>
      {photo && <Photo src={photo} alt={label} />}
      <label className={`block cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-action ${off ? "opacity-60" : ""} ${photo ? "mt-1 text-sm text-action underline" : "grid aspect-[5/3] place-content-center rounded border-2 border-dashed border-action bg-page p-3 text-center font-medium text-action hover:bg-white"}`}>
        {state.saving ? "Saving..." : photo ? "Replace photo" : `Add ${label.toLowerCase()}`}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={off} className="sr-only" aria-label={`${photo ? "Replace" : "Add"} ${label.toLowerCase()}`}
          onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {state.error && <p role="alert" className="mt-1 text-sm text-stop">{state.error}</p>}
    </div>
  );
}
