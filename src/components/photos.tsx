import Image from "next/image";
import type { Look } from "@/lib/analysis";
import type { Angle } from "@/lib/types";

export const NAMES: Record<Angle, string> = { front: "Front", rear: "Rear", dash: "Dashboard" };
const url = (id: string) => `/api/photos/${id}`;

type Box = Look["findings"][number]["box"];

/** src is the id of a stored photo. */
export function Photo({ src, alt, boxes = [] }: { src: string; alt: string; boxes?: { box: Box; number: number }[] }) {
  return (
    <div className="relative overflow-hidden rounded bg-line">
      <Image src={url(src)} alt={alt} width={1400} height={829} unoptimized className="h-auto w-full" />
      {boxes.map(({ box, number }) => (
        <span key={number} className="absolute border-2 border-stop" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }}>
          <span className="absolute -top-6 left-[-2px] bg-stop px-1.5 text-sm font-semibold text-white">{number}</span>
        </span>
      ))}
    </div>
  );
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
        className="aspect-[5/3] rounded bg-line bg-no-repeat"
        style={{ backgroundImage: `url("${url(src)}")`, backgroundSize: `${zoom * 100}% auto`, backgroundPosition: `${place(box.x + box.width / 2)}% ${place(box.y + box.height / 2)}%` }}
      />
      <figcaption className="mt-1 text-sm text-muted">{label}</figcaption>
    </figure>
  );
}
