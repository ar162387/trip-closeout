import { readPhoto } from "@/lib/photos";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const photo = await readPhoto((await params).id);
  if (!photo) return new Response("Not found", { status: 404 });
  // A stored photo never changes. A new one gets a new id.
  return new Response(new Uint8Array(photo), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
}
