"use client";
import { useState } from "react";
import { secondary } from "./ui";

export function CopyButtons({ message }: { message: string }) {
  const [copied, setCopied] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("Copied");
    } catch {
      setCopied("Could not copy. Select the text instead.");
    }
  }
  return (
    <div className="no-print flex flex-wrap items-center gap-4">
      <button type="button" onClick={copy} className={secondary}>Copy message</button>
      <button type="button" onClick={() => window.print()} className={secondary}>Print or save as PDF</button>
      <span role="status" className="text-muted">{copied}</span>
    </div>
  );
}
