// Real results from the live check, recorded with `npm run record`. Not written by hand.
import type { SavedTrip } from "@/lib/analysis";
import results from "./results.json";

export const savedResults = results as Record<string, SavedTrip>;
