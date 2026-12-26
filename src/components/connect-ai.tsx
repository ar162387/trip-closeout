"use client";
import { useRef, useState } from "react";
import { Icon } from "./icon";
import { alert, field, label, primary, secondary } from "./ui";
import { CONNECT_ID, keyHeader, openConnect, setConnection, useConnection, type Connection } from "./use-connection";

const NAMES = { none: "not connected", plan: "my Claude plan", key: "my API key" };

export function ConnectAi() {
  const connection = useConnection();
  const dialog = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState("");
  const [checking, setChecking] = useState<"plan" | "key" | null>(null);
  const [error, setError] = useState<{ via: "plan" | "key"; text: string } | null>(null);

  async function connect(next: Extract<Connection, { via: "plan" | "key" }>) {
    setChecking(next.via);
    setError(null);
    try {
      const response = await fetch("/api/connect", {
        method: "POST",
        headers: { "content-type": "application/json", ...keyHeader(next) },
        body: JSON.stringify({ via: next.via }),
      });
      const body = await response.json();
      if (!response.ok) return setError({ via: next.via, text: body.error });
      setConnection(next);
      setKey("");
      dialog.current?.close();
    } catch {
      setError({ via: next.via, text: "Could not check the connection. Try again." });
    } finally {
      setChecking(null);
    }
  }
  function disconnect() {
    setConnection({ via: "none" });
    dialog.current?.close();
  }
  const problem = (via: "plan" | "key") => error?.via === via && <p role="alert" className={`${alert} mt-3`}>{error.text}</p>;

  return (
    <>
      <button type="button" onClick={openConnect} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-field px-3 text-sm hover:border-muted hover:bg-page">
        <span className={`size-2 shrink-0 rounded-full ${connection.via === "none" ? "bg-muted/50" : "bg-ok"}`} />
        <span>Claude<span className="max-sm:sr-only">: {NAMES[connection.via]}</span></span>
        <span className="font-medium text-action">{connection.via === "none" ? "Connect AI" : "Change"}</span>
      </button>
      <dialog ref={dialog} id={CONNECT_ID} aria-labelledby="connect-title" className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl bg-white p-5 text-ink shadow-xl backdrop:bg-ink/50 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="connect-title" className="text-xl font-semibold">Connect AI</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 -mt-1 grid size-10 cursor-pointer place-content-center rounded-md text-muted hover:bg-page hover:text-ink"><Icon name="close" className="size-5" /></button>
        </div>
        <p className="mt-1 text-muted">Claude checks return photos for new damage and reads the dashboard. Without it, you fill these in yourself.</p>

        <section className="mt-5 border-t border-line pt-4">
          <h3 className="font-semibold">My Claude plan</h3>
          <p className="mt-1 text-muted">Uses Claude Code on this computer and your plan&apos;s normal limits. Install it and sign in once by running <code className="font-mono text-sm">claude</code> in a terminal.</p>
          <button type="button" onClick={() => connect({ via: "plan" })} disabled={checking !== null} className={`${primary} mt-3`}>{checking === "plan" ? "Checking..." : "Use my Claude plan"}</button>
          {problem("plan")}
        </section>

        <section className="mt-5 border-t border-line pt-4">
          <h3 className="font-semibold">My API key</h3>
          <p className="mt-1 text-muted">Each check is billed to your Claude API account. The key stays in this tab and is not saved by the app.</p>
          <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void connect({ via: "key", key: key.trim() }); }}>
            <label className="grow"><span className={label}>Claude API key</span>
              <input type="password" autoComplete="off" spellCheck={false} required value={key} onChange={(e) => setKey(e.target.value)} className={`${field} w-full`} /></label>
            <button type="submit" disabled={checking !== null} className={primary}>{checking === "key" ? "Checking..." : "Use my API key"}</button>
          </form>
          {problem("key")}
        </section>

        {connection.via !== "none" && (
          <section className="mt-5 border-t border-line pt-4">
            <button type="button" onClick={disconnect} className={secondary}>Disconnect</button>
          </section>
        )}
      </dialog>
    </>
  );
}
