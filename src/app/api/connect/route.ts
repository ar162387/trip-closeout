import { keyProblem } from "@/lib/claude-key";
import { planProblem } from "@/lib/claude-plan";
import { fromAnotherSite, keyFrom, planAllowed } from "@/lib/guard";

const reply = (problem: string | null) => Response.json(problem ? { error: problem } : { ok: true }, { status: problem ? 400 : 200 });

/** Checks a connection when the person asks for one. Nothing is remembered on the server. */
export async function POST(request: Request) {
  if (fromAnotherSite(request)) return reply("Not allowed from another site.");
  const { via } = (await request.json().catch(() => ({}))) as { via?: string };

  if (via === "plan")
    return reply(planAllowed(request) ? await planProblem() : "A Claude plan only works when you run this app on your own computer with `npm run dev`.");
  if (via === "key") {
    const key = keyFrom(request);
    return reply(key ? await keyProblem(key) : "That does not look like an API key.");
  }
  return reply("Unknown connection.");
}
