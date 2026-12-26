"use client";
// The chosen connection lives in this browser tab only and is gone when the tab closes.
import { useSyncExternalStore } from "react";

export type Connection = { via: "saved" } | { via: "plan" } | { via: "key"; key: string };

const KEY = "trip-closeout-connection";
const saved: Connection = { via: "saved" };
let cache: Connection | null = null;
const listeners = new Set<() => void>();

function read(): Connection {
  if (!cache) {
    try {
      cache = (JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Connection | null) ?? saved;
    } catch {
      cache = saved;
    }
  }
  return cache;
}

export function setConnection(next: Connection) {
  cache = next;
  try {
    if (next.via === "saved") sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useConnection = () => useSyncExternalStore(subscribe, read, () => saved);
export const keyHeader = (c: Connection): Record<string, string> => (c.via === "key" ? { "x-claude-key": c.key } : {});
