import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { askWithKey, explainKeyError } from "@/lib/claude-key";
import { askWithPlan } from "@/lib/claude-plan";
import { fromAnotherSite, keyFrom, planAllowed } from "@/lib/guard";
import { savedResults } from "@/data/saved";
import { getTrip } from "@/lib/trips";
import type { Angle } from "@/lib/types";

// Each job only gets the photos it needs.
const ANGLES_FOR = { dash: ["dash"], look: ["front", "rear"] } satisfies Record<string, Angle[]>;
const MAX_BYTES = 10 * 1024 * 1024;
const fail = (status: number, error: string) => Response.json({ error }, { status });
let busy = false;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (fromAnotherSite(request)) return fail(403, "Not allowed from another site.");

  const { id } = await params;
  const trip = getTrip(id);
  if (!trip) return fail(404, "Trip not found.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Could not read the photos.");
  }
  const task = form.get("task");
  if (task !== "dash" && task !== "look") return fail(400, "Unknown check.");
  const angles: Angle[] = ANGLES_FOR[task];
  const uploads = new Map(angles.map((a) => [a, form.get(a)] as const).filter(([, f]) => f instanceof File)) as Map<string, File>;

  const via = form.get("via") ?? "saved";
  if (via === "saved") {
    if (uploads.size > 0) return fail(409, "Saved results only cover the sample photos. Connect AI to check your own.");
    const saved = savedResults[trip.id]?.[task];
    return saved ? Response.json(saved) : fail(404, "No saved result for this trip.");
  }

  if (via !== "plan" && via !== "key") return fail(400, "Unknown connection.");
  const key = keyFrom(request);
  if (via === "key" && !key) return fail(401, "Enter your API key again.");
  if (via === "plan" && !planAllowed(request)) return fail(403, "A Claude plan only works when you run this app on your own computer.");

  // One plan check at a time, so a double click cannot use the allowance twice.
  if (via === "plan" && busy) return fail(429, "The AI is already checking photos. Try again in a moment.");
  if (via === "plan") busy = true;
  try {
    const photos: Record<string, Buffer> = {};
    for (const angle of angles) {
      if (task === "look") photos[`before-${angle}`] = await readFile(path.join(process.cwd(), "public", trip.photos.before[angle]));
      const upload = uploads.get(angle);
      if (!upload) {
        photos[`after-${angle}`] = await readFile(path.join(process.cwd(), "public", trip.photos.after[angle]));
        continue;
      }
      if (upload.size > MAX_BYTES) return fail(413, "Each photo must be under 10 MB.");
      try {
        photos[`after-${angle}`] = await sharp(Buffer.from(await upload.arrayBuffer())).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).jpeg().toBuffer();
      } catch {
        return fail(415, `The ${angle} file is not a photo we can read.`);
      }
    }
    const { data, model } = via === "key" ? await askWithKey(key!, task, photos) : await askWithPlan(task, photos);
    return Response.json({ data, model, source: "live", ranAt: new Date().toISOString() });
  } catch (error) {
    const keyProblem = via === "key" ? explainKeyError(error) : null;
    if (keyProblem) return fail(502, keyProblem);
    console.error(error);
    return fail(502, "The AI did not finish. Try again, or carry on without it.");
  } finally {
    if (via === "plan") busy = false;
  }
}
