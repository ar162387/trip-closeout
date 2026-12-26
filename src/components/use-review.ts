"use client";
// Reviews are kept in this browser only. There is no database in the demo.
import { useCallback, useSyncExternalStore } from "react";
import { emptyReview, type Review } from "@/lib/review";

const KEY = "trip-closeout-v1";
type Store = Record<string, Review>;
const nothing: Store = {};
let cache: Store | null = null;
const listeners = new Set<() => void>();

function read(): Store {
  if (!cache) {
    try {
      cache = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Store;
    } catch {
      cache = {};
    }
  }
  return cache;
}
function write(next: Store) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the review still works until the tab closes.
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useReviews = () => useSyncExternalStore(subscribe, read, () => nothing);
export const resetReviews = () => write({});

export function useReview(id: string) {
  const review = useReviews()[id] ?? emptyReview;
  const update = useCallback((patch: (r: Review) => Partial<Review>) => {
    const current = read()[id] ?? emptyReview;
    write({ ...read(), [id]: { ...current, ...patch(current) } });
  }, [id]);
  return [review, update] as const;
}
