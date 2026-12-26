import "server-only";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const hostname = (host: string) => host.replace(/:\d+$/, "");

/** Other websites must not be able to use someone's connection through their browser. */
export function fromAnotherSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

/** A Claude plan is personal, so it only works in `npm run dev` on the person's own computer. */
export const planAllowed = (request: Request) =>
  process.env.NODE_ENV === "development" && LOCAL.has(hostname(request.headers.get("host") ?? ""));

/** The key arrives with each request. It is never stored or logged on the server. */
export function keyFrom(request: Request): string | null {
  const key = request.headers.get("x-claude-key")?.trim() ?? "";
  return /^[\x21-\x7e]{10,300}$/.test(key) ? key : null;
}
