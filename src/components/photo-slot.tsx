"use client";
import { useState } from "react";
import { Icon } from "./icon";
import { Photo } from "./photos";
import { link as linkStyle } from "./ui";

interface Props {
  label: string;
  photo?: string;
  disabled?: boolean;
  caption?: string;
  onPhoto: (id: string) => void;
}

/** Shows a stored photo and lets the operator add or replace it. */
export function PhotoSlot({ label, photo, disabled = false, caption, onPhoto }: Props) {
  const [state, setState] = useState<{ saving: boolean; error: string }>({ saving: false, error: "" });
  const [over, setOver] = useState(false);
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

  // Photos can also be dragged onto the box from a folder.
  const drop = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!off) setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); if (!off) void upload(e.dataTransfer.files[0]); },
  };
  const input = (
    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={off} className="sr-only" aria-label={`${photo ? "Replace" : "Add"} ${label.toLowerCase()}`}
      onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
  );
  const focus = "focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-action";

  return (
    <div {...drop}>
      {photo ? (
        <>
          <div className={over ? "rounded-md outline-3 outline-action" : ""}><Photo src={photo} alt={label} whole /></div>
          <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-sm">
            {caption && <span className="text-muted">{caption}</span>}
            <label className={`cursor-pointer rounded ${linkStyle} ${focus} ${off ? "opacity-55" : ""}`}>{state.saving ? "Saving..." : "Replace photo"}{input}</label>
          </div>
        </>
      ) : (
        <label className={`flex aspect-[3/2] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed p-3 text-center text-sm font-medium text-action transition-colors hover:border-action hover:bg-action-soft ${focus} ${over ? "border-action bg-action-soft" : "border-field bg-page"} ${off ? "opacity-55" : ""}`}>
          <Icon name="camera" className="size-6" />
          {state.saving ? "Saving..." : `Add ${label.toLowerCase()}`}
          {input}
        </label>
      )}
      {state.error && <p role="alert" className="mt-1.5 text-sm text-stop">{state.error}</p>}
    </div>
  );
}
