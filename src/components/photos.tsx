import Image from "next/image";
import type { Look } from "@/lib/analysis";
import type { Angle } from "@/lib/types";

export const NAMES: Record<Angle, string> = { front: "Front", rear: "Rear", dash: "Dashboard" };
const url = (id: string) => `/api/photos/${id}`;

type Box = Look["findings"][number]["box"];

/** src is the id of a stored photo. "whole" never crops, so nothing on the car is hidden, and opens full size. */
export function Photo({ src, alt, whole = false }: { src: string; alt: string; whole?: boolean }) {
  const image = <Image src={url(src)} alt={alt} width={1400} height={933} unoptimized className={`aspect-[3/2] w-full rounded-md ${whole ? "bg-black object-contain" : "bg-line object-cover"}`} />;
  return whole ? <a href={url(src)} target="_blank" rel="noreferrer" title="Open full size" className="block">{image}</a> : image;
}

/** The same area of a photo, enlarged, so the operator can judge the AI's finding. */
export function Closeup({ src, box, label }: { src: string; box: Box; label: string }) {
  const zoom = Math.min(5, Math.max(1.2, 0.55 / Math.max(box.width, box.height, 0.01)));
  const place = (center: number) => Math.min(100, Math.max(0, ((center * zoom - 0.5) / (zoom - 1)) * 100));
  return (
    <figure>
      <div
        role="img"
        aria-label={`${label}, close-up`}
        className="aspect-[3/2] rounded-md bg-line bg-no-repeat"
        style={{ backgroundImage: `url("${url(src)}")`, backgroundSize: `${zoom * 100}% auto`, backgroundPosition: `${place(box.x + box.width / 2)}% ${place(box.y + box.height / 2)}%` }}
      />
      <figcaption className="mt-1.5 text-sm text-muted">{label}</figcaption>
    </figure>
  );
}
