"use client";
import { useRef, useState } from "react";
import { field, primary, secondary } from "./ui";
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
  const problem = (via: "plan" | "key") => error?.via === via && <p role="alert" className="mt-3 rounded bg-stop-soft px-3 py-2 text-stop">{error.text}</p>;

  return (
    <>
      <button type="button" onClick={openConnect} className="rounded border border-line px-3 py-1.5 text-sm hover:bg-page">
        Claude: {NAMES[connection.via]} <span className="font-medium text-action underline">{connection.via === "none" ? "Connect AI" : "Change"}</span>
      </button>
      <dialog ref={dialog} id={CONNECT_ID} aria-labelledby="connect-title" className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-lg bg-white p-5 text-ink backdrop:bg-ink/50 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="connect-title" className="text-xl font-semibold">Connect AI</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="text-action underline">Close</button>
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
            <label className="grow"><span className="mb-1 block text-sm">Claude API key</span>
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
