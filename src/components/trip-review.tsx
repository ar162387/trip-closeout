"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { closeTrip, saveReview } from "@/app/actions";
import type { AiResult, Dash, Look, Task } from "@/lib/analysis";
import { formatMoney, holdStatus, settle } from "@/lib/closeout";
import { FUEL_LEVELS, formatTime, inputTime, plural } from "@/lib/format";
import { parseAmount, summarize, type Review } from "@/lib/review";
import { ANGLES, type Angle, type Trip } from "@/lib/types";
import { DamageCheck } from "./damage-check";
import { HoldBadge } from "./hold-badge";
import { PageTitle, Plate, StepTitle } from "./parts";
import { PhotoSlot } from "./photo-slot";
import { NAMES, Photo } from "./photos";
import { alert, card, field, label, primary, secondary } from "./ui";
import { keyHeader, openConnect, useConnection } from "./use-connection";

export function TripReview({ trip: started, saved, now: openedAt }: { trip: Trip; saved: Review; now: string }) {
  const [review, setReview] = useState(saved);
  const connection = useConnection();
  const [running, setRunning] = useState<Task[]>([]);
  const [errors, setErrors] = useState<Partial<Record<Task, string>>>({});
  const [closeError, setCloseError] = useState("");
  const [closing, startClosing] = useTransition();

  // Every change is saved shortly after it is made, so the check can be finished later.
  const changed = useRef(false);
  const update = (patch: (r: Review) => Partial<Review>) => {
    changed.current = true;
    setReview((r) => ({ ...r, ...patch(r) }));
  };
  useEffect(() => {
    if (!changed.current) return;
    const timer = setTimeout(() => void saveReview(started.id, review).catch(() => {}), 300);
    return () => clearTimeout(timer);
  }, [started.id, review]);

  const trip = { ...started, returnedAt: review.returnedAt };
  const now = new Date(openedAt);
  const { suggested, damage, charges, todo } = summarize(trip, review);
  const money = settle(trip, charges, now);
  const hold = holdStatus(trip, now);
  const busy = running.length > 0;
  const allPhotos = ANGLES.every((a) => review.photos[a]);
  // The newest photos, so an answer about replaced ones is never used.
  const latest = useRef(saved.photos);

  async function ask<T extends Dash | Look>(task: Task): Promise<AiResult<T> | null> {
    const photos = latest.current;
    try {
      const response = await fetch(`/api/trips/${trip.id}/analyze`, {
        method: "POST",
        headers: { "content-type": "application/json", ...keyHeader(connection) },
        body: JSON.stringify({ task, via: connection.via, photos }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      return photos === latest.current ? (body as AiResult<T>) : null;
    } catch (e) {
      setErrors((x) => ({ ...x, [task]: e instanceof Error && e.message ? e.message : "Claude did not finish. Try again, or fill it in yourself." }));
      return null;
    } finally {
      setRunning((r) => r.filter((t) => t !== task));
    }
  }
  async function readDash() {
    const dash = await ask<Dash>("dash");
    if (!dash) return;
    const { odometer, fuelEighths } = dash.data;
    // Keep what the operator typed for anything Claude could not read.
    update((r) => ({ dash, odometer: odometer?.toString() ?? r.odometer, fuelEighths: fuelEighths ?? r.fuelEighths }));
    if (odometer === null || fuelEighths === null) setErrors((x) => ({ ...x, dash: "Claude could not read everything in that photo. Fill in the rest yourself." }));
  }
  async function findDamage() {
    const look = await ask<Look>("look");
    if (look) update(() => ({ look, decisions: {} }));
  }
  function check(tasks: Task[]) {
    if (connection.via === "none") return void openConnect();
    setErrors({});
    setRunning(tasks);
    if (tasks.includes("dash")) void readDash();
    if (tasks.includes("look")) void findDamage();
  }

  // Answers based on an old photo are out of date.
  function addPhoto(angle: Angle, id: string) {
    latest.current = { ...latest.current, [angle]: id };
    update((r) => ({ photos: { ...r.photos, [angle]: id }, ...(angle === "dash" ? { dash: undefined, odometer: "", fuelEighths: null } : { look: undefined, decisions: {} }) }));
    // Once Claude is connected, the check starts by itself when the last photo is in.
    if (connection.via === "none" || !ANGLES.every((a) => latest.current[a])) return;
    const tasks: Task[] = [];
    if (angle === "dash" || !review.dash) tasks.push("dash");
    if (angle !== "dash" || !review.look) tasks.push("look");
    check(tasks);
  }

  function finish() {
    setCloseError("");
    changed.current = false;
    startClosing(async () => {
      const problem = await closeTrip(trip.id, review);
      if (problem) setCloseError(problem.error);
    });
  }

  const top = (
    <PageTitle back={{ href: "/", name: "Your cars" }} title={`${trip.renter}, ${trip.car}`} side={<HoldBadge trip={trip} now={now} />}>
      <Plate>{trip.plate}</Plate>
      <span>Trip T-{trip.id}</span>
      <span>{plural(trip.days, "day")} at {formatMoney(trip.dailyCents)}</span>
      <span>Due {formatTime(trip.dueAt)}</span>
    </PageTitle>
  );
  if (!review.returnedAt)
    return (
      <>
        {top}
        <section className={`${card} grid items-center gap-6 sm:grid-cols-2 sm:gap-8`}>
          <Photo src={trip.before.front} alt={`${trip.car} at pickup`} />
          <div>
            <h2 className="text-xl font-semibold">Is the car back?</h2>
            <p className="mb-5 mt-2 text-muted">Take a photo of the front, the rear and the dashboard, then start the check.</p>
            <button type="button" onClick={() => update(() => ({ returnedAt: new Date().toISOString() }))} className={primary}>The car is back</button>
          </div>
        </section>
      </>
    );

  const priced = (amount: string) => parseAmount(amount) !== null;
  const damageDone =
    review.sawDamage !== null &&
    (review.look?.data.findings ?? []).every((_, i) => { const d = review.decisions[i]; return d && (d.status !== "charge" || priced(d.amount)); }) &&
    (!review.sawDamage || (review.ownDamage.length > 0 && review.ownDamage.every((d) => d.label.trim() && d.isNew !== null && (!d.isNew || priced(d.amount)))));
  const photoHint = review.look ? `Checked by Claude ${formatTime(review.look.ranAt)}.`
    : connection.via === "none" ? "Finds new damage and reads mileage and fuel. You can also fill everything in yourself."
    : "Starts by itself once all three photos are added.";
  const row = "flex justify-between gap-4";

  return (
    <>
      {top}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21.5rem]">
        <div className="min-w-0 space-y-6">
          <section className={card}>
            <StepTitle number={1} done={allPhotos} title="Return photos">
              <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">Returned
                <input type="datetime-local" value={inputTime(review.returnedAt)} onChange={(e) => { const t = new Date(e.target.value); if (!Number.isNaN(t.getTime())) update(() => ({ returnedAt: t.toISOString() })); }} className={`${field} font-normal`} /></label>
            </StepTitle>
            <div className="grid gap-5 sm:grid-cols-3 sm:gap-4">
              {ANGLES.map((a) => (
                <div key={a}>
                  <h3 className="mb-2 font-medium">{NAMES[a]}</h3>
                  <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-1">
                    <figure><Photo src={trip.before[a]} alt={`${NAMES[a]} at pickup`} whole /><figcaption className="mt-1.5 text-sm text-muted">At pickup</figcaption></figure>
                    <PhotoSlot label={`${NAMES[a]} return photo`} photo={review.photos[a]} disabled={busy || closing} onPhoto={(id) => addPhoto(a, id)} caption="At return" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 border-t border-line pt-5">
              {busy ? (
                <div role="status">
                  <p className="mb-3 font-medium">Claude is checking your photos. This usually takes 10 to 20 seconds.</p>
                  <div className="progress" />
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <button type="button" onClick={() => check(["dash", "look"])} disabled={!allPhotos} className={review.look ? secondary : primary}>{review.look ? "Check again with Claude" : "Check photos with Claude"}</button>
                  <p role="status" className="max-w-md text-sm text-muted">{photoHint}</p>
                </div>
              )}
            </div>
            {errors.look && <p role="alert" className={`${alert} mt-4`}>{errors.look}</p>}
          </section>

          <DamageCheck trip={trip} review={review} update={update} done={damageDone} />

          <section className={card}>
            <StepTitle number={3} done={review.odometer !== "" && review.fuelEighths !== null} title="Mileage and fuel">
              <p role="status" className="text-sm text-muted">{review.dash ? "Read by Claude. Correct it if it is wrong." : ""}</p>
            </StepTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={label}>Return mileage <span className="font-normal text-muted">(pickup {trip.pickup.odometer.toLocaleString("en-US")})</span></span>
                <input inputMode="numeric" value={review.odometer} onChange={(e) => { const odometer = e.target.value.replace(/\D/g, "").slice(0, 7); update(() => ({ odometer })); }} className={`${field} w-full`} />
              </label>
              <label className="block">
                <span className={label}>Return fuel <span className="font-normal text-muted">(pickup {FUEL_LEVELS[trip.pickup.fuelEighths]})</span></span>
                <select value={review.fuelEighths ?? ""} onChange={(e) => { const v = e.target.value; update(() => ({ fuelEighths: v === "" ? null : Number(v) })); }} className={`${field} w-full`}>
                  <option value="">Choose</option>
                  {FUEL_LEVELS.map((name, i) => <option key={name} value={i}>{name}</option>)}
                </select>
              </label>
            </div>
            {errors.dash && <p role="alert" className={`${alert} mt-4`}>{errors.dash}</p>}
          </section>
        </div>

        <aside className={`${card} lg:sticky lg:top-22 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto`}>
          <h2 className="text-lg font-semibold">Charges</h2>
          <p className="mt-1 text-sm text-muted">
            {hold.state === "expired"
              ? `The deposit hold ended ${formatTime(trip.deposit.expiresAt)}, so any charges need a payment link.`
              : `Use the ${formatMoney(trip.deposit.holdCents)} deposit before ${formatTime(trip.deposit.expiresAt)}.`}
          </p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {suggested.map((c) => {
              const off = review.removed.includes(c.id);
              return (
                <li key={c.id} className={`${row} py-3`}>
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input type="checkbox" className="mt-1 size-4 shrink-0" checked={!off} onChange={() => update((r) => ({ removed: off ? r.removed.filter((x) => x !== c.id) : [...r.removed, c.id] }))} />
                    <span><span className={off ? "text-muted line-through" : "font-medium"}>{c.label}</span><span className="mt-0.5 block text-sm text-muted">{c.detail}</span></span>
                  </label>
                  <span className={`tabular-nums ${off ? "text-muted line-through" : ""}`}>{formatMoney(c.cents)}</span>
                </li>
              );
            })}
            {damage.map((c) => (
              <li key={c.id} className={`${row} py-3`}>
                <span className="font-medium">{c.label}</span>
                <span className="tabular-nums">{formatMoney(c.cents)}</span>
              </li>
            ))}
            {suggested.length + damage.length === 0 && <li className="py-3 text-muted">{todo.length === 0 ? "Nothing to charge." : "Charges appear here as you fill in the return."}</li>}
          </ul>
          <dl className="mt-4 space-y-1.5 tabular-nums">
            <div className={`${row} items-baseline`}><dt className="font-semibold">Total</dt><dd className="text-2xl font-semibold tracking-tight">{formatMoney(money.totalCents)}</dd></div>
            {hold.state !== "expired" && <div className={`${row} text-sm text-muted`}><dt>From the deposit hold</dt><dd>{formatMoney(money.fromDepositCents)}</dd></div>}
            {hold.state !== "expired" && <div className={`${row} text-sm text-muted`}><dt>Hold released to renter</dt><dd>{formatMoney(money.releasedCents)}</dd></div>}
            {money.toInvoiceCents > 0 && <div className={`${row} text-sm text-stop`}><dt>{hold.state === "expired" ? "Hold expired, request by payment link" : "Above the hold, request by payment link"}</dt><dd>{formatMoney(money.toInvoiceCents)}</dd></div>}
          </dl>
          <div className="mt-5">
            {busy ? (
              <p className="rounded-md bg-urgent-soft px-4 py-3 text-sm font-medium text-urgent">Wait for Claude to finish checking the photos before you close this return.</p>
            ) : todo.length > 0 ? (
              <div className="rounded-md bg-urgent-soft px-4 py-3 text-sm text-urgent">
                <p className="font-semibold">Before you finish</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">{todo.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            ) : (
              <div className="space-y-3">
                {!review.look && (
                  <>
                    <div className="rounded-md bg-urgent-soft px-4 py-3 text-sm text-urgent">
                      <p className="font-semibold">Claude has not checked these photos for damage</p>
                      <p className="mt-1">If you close now, only the damage you added yourself will be charged.</p>
                    </div>
                    <button type="button" onClick={() => check(review.dash ? ["look"] : ["dash", "look"])} disabled={closing} className={`${primary} w-full`}>Check photos with Claude</button>
                  </>
                )}
                <button type="button" onClick={finish} disabled={closing} className={`${review.look ? primary : secondary} w-full`}>{closing ? "Closing..." : review.look ? "Approve and close return" : "Close without Claude's check"}</button>
                <p className="text-sm text-muted">This writes the message to {trip.renter} and saves the return photos as the car&apos;s new pickup photos. No payment is taken.</p>
              </div>
            )}
            {closeError && <p role="alert" className={`${alert} mt-3`}>{closeError}</p>}
          </div>
        </aside>
      </div>
    </>
  );
}
