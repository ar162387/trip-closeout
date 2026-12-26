import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { AnalysisResult } from "@/lib/analysis";
import { analyzePhotos } from "@/lib/claude";
import { savedResults } from "@/data/saved";
import { getTrip } from "@/lib/trips";
import { ANGLES } from "@/lib/types";

const MAX_BYTES = 10 * 1024 * 1024;
const fail = (status: number, error: string) => Response.json({ error }, { status });
let busy = false;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Other websites must not be able to spend this machine's Claude allowance.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return fail(403, "Not allowed from another site.");

  const { id } = await params;
  const trip = getTrip(id);
  if (!trip) return fail(404, "Trip not found.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Could not read the photos.");
  }
  const uploads = new Map(ANGLES.map((a) => [a, form.get(a)] as const).filter(([, f]) => f instanceof File)) as Map<string, File>;

  if (process.env.LIVE_AI !== "1") {
    if (uploads.size > 0) return fail(409, "This copy only has saved results for the sample photos. Turn on the live check to use your own.");
    const saved = savedResults[trip.id];
    return saved ? Response.json(saved) : fail(404, "No saved result for this trip.");
  }

  if (busy) return fail(429, "A photo check is already running. Try again in a moment.");
  busy = true;
  try {
    const photos: Record<string, Buffer> = {};
    for (const angle of ANGLES) {
      photos[`before-${angle}`] = await readFile(path.join(process.cwd(), "public", trip.photos.before[angle]));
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
    const { analysis, model } = await analyzePhotos(photos);
    return Response.json({ analysis, model, source: "live", ranAt: new Date().toISOString() } satisfies AnalysisResult);
  } catch (error) {
    console.error(error);
    return fail(502, "The photo check did not finish. Try again, or enter the details by hand.");
  } finally {
    busy = false;
  }
}
