import Link from "next/link";
import { Icon } from "./icon";

export function Plate({ children }: { children: string }) {
  return <span className="inline-block whitespace-nowrap rounded border border-field bg-white px-1.5 py-px font-mono text-[0.8125rem] font-medium text-ink">{children}</span>;
}

interface TitleProps {
  back?: { href: string; name: string };
  title: string;
  children?: React.ReactNode;
  side?: React.ReactNode;
}
export function PageTitle({ back, title, children, side }: TitleProps) {
  return (
    <div className="mb-7">
      {back && <Link href={back.href} className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><Icon name="back" />{back.name}</Link>}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-balance">{title}</h1>
          {children && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted">{children}</div>}
        </div>
        {side}
      </div>
    </div>
  );
}

/** The heading of one step in a return. The number turns into a tick when it is finished. */
export function StepTitle({ number, done, title, children }: { number: number; done: boolean; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <span className={`grid size-7 place-content-center rounded-full text-sm ${done ? "bg-ok text-white" : "bg-page text-ink ring-1 ring-inset ring-field"}`}>
          {done ? <><Icon name="check" /><span className="sr-only">Step {number}, done:</span></> : number}
        </span>
        {title}
      </h2>
      {children}
    </div>
  );
}
