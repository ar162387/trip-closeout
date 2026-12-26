import { fromAnotherSite } from "@/lib/guard";
import { savePhoto } from "@/lib/photos";

const MAX_BYTES = 20 * 1024 * 1024;
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (fromAnotherSite(request)) return fail(403, "Not allowed from another site.");
  const file = (await request.formData().catch(() => null))?.get("photo");
  if (!(file instanceof File)) return fail(400, "Choose a photo.");
  if (file.size > MAX_BYTES) return fail(413, "The photo must be under 20 MB.");
  try {
    return Response.json({ id: await savePhoto(Buffer.from(await file.arrayBuffer())) });
  } catch {
    return fail(415, "That file is not a photo we can read. Use a JPG, PNG or WebP.");
  }
}
