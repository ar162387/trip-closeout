import { z } from "zod";
import { askWithKey, explainKeyError } from "@/lib/claude-key";
import { askWithPlan } from "@/lib/claude-plan";
import { fromAnotherSite, keyFrom, planAllowed } from "@/lib/guard";
import { readPhoto } from "@/lib/photos";
import { getTrip } from "@/lib/store";
import type { Angle } from "@/lib/types";

const bodySchema = z.object({
  task: z.enum(["dash", "look"]),
  via: z.enum(["plan", "key"]),
  photos: z.partialRecord(z.enum(["front", "rear", "dash"]), z.uuid()),
});
// Each job only gets the photos it needs.
const ANGLES_FOR = { dash: ["dash"], look: ["front", "rear"] } satisfies Record<string, Angle[]>;
const fail = (status: number, error: string) => Response.json({ error }, { status });
const running = new Set<string>();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (fromAnotherSite(request)) return fail(403, "Not allowed from another site.");
  const record = getTrip(Number((await params).id));
  if (!record) return fail(404, "Trip not found.");
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "Unknown check.");
  const { task, via } = body.data;

  const key = keyFrom(request);
  if (via === "key" && !key) return fail(401, "Enter your API key again.");
  if (via === "plan" && !planAllowed(request)) return fail(403, "A Claude plan only works when you run this app on your own computer.");

  const photos: Record<string, Buffer> = {};
  for (const angle of ANGLES_FOR[task]) {
    const after = await readPhoto(body.data.photos[angle] ?? "");
    if (!after) return fail(400, `Add the ${angle === "dash" ? "dashboard" : angle} return photo first.`);
    if (task === "look") {
      const before = await readPhoto(record.trip.before[angle]);
      if (!before) return fail(500, `The ${angle} pickup photo is missing.`);
      photos[`before-${angle}`] = before;
    }
    photos[`after-${angle}`] = after;
  }

  // The same check cannot run twice at once, so a double click does not cost twice.
  const job = `${record.trip.id}-${task}`;
  if (running.has(job)) return fail(429, "Claude is already checking these photos. Try again in a moment.");
  running.add(job);
  try {
    const { data, model } = via === "key" ? await askWithKey(key!, task, photos) : await askWithPlan(task, photos);
    return Response.json({ data, model, ranAt: new Date().toISOString() });
  } catch (error) {
    const keyProblem = via === "key" ? explainKeyError(error) : null;
    if (keyProblem) return fail(502, keyProblem);
    console.error(error);
    return fail(502, "Claude did not finish. Try again, or fill it in yourself.");
  } finally {
    running.delete(job);
  }
}
