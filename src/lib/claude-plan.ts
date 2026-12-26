// "My Claude plan": runs the check through the Claude Code program on this computer, using its own sign-in.
// This app never sees or stores that sign-in. It only works on your own machine, for you.
import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { z } from "zod";
import { TASKS, type Task } from "./analysis";
import { PROMPTS } from "./prompts";

const MODEL = process.env.CLAUDE_MODEL || "sonnet";
const TIMEOUT_MS = 120_000;

function program(): string {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const usual = path.join(homedir(), ".local/bin/claude");
  return existsSync(/* turbopackIgnore: true */ usual) ? usual : "claude";
}

function run(args: string[], options: { cwd?: string; input?: string; timeout: number }): Promise<string> {
  // A minimal environment: an API key set elsewhere on this machine can never be billed by accident.
  const env = { HOME: process.env.HOME, PATH: process.env.PATH, USER: process.env.USER } as unknown as NodeJS.ProcessEnv;
  return new Promise((resolve, reject) => {
    const child = spawn(/* turbopackIgnore: true */ program(), args, { cwd: options.cwd, env, timeout: options.timeout });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve(out) : reject(new Error(`Claude Code stopped (${code ?? "timed out"}): ${(err || out).slice(0, 400)}`)),
    );
    child.stdin.on("error", () => {});
    child.stdin.end(options.input ?? "");
  });
}

/** Returns a problem to show, or null when Claude Code is installed and signed in. Uses no allowance. */
export async function planProblem(): Promise<string | null> {
  try {
    const status = JSON.parse(await run(["auth", "status"], { timeout: 15_000 }));
    return status.loggedIn && status.authMethod === "claude.ai" ? null : "Claude Code is not signed in with a Claude plan. Run `claude` in a terminal, sign in, then try again.";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "Claude Code is not installed on this computer. Install it, sign in, then try again.";
    return "Claude Code is not signed in. Run `claude` in a terminal, sign in, then try again.";
  }
}

export async function askWithPlan(task: Task, photos: Record<string, Buffer>) {
  const dir = await mkdtemp(path.join(tmpdir(), "trip-closeout-"));
  try {
    await Promise.all(Object.entries(photos).map(([name, data]) => writeFile(path.join(dir, `${name}.jpg`), data)));
    const reply = JSON.parse(
      await run(
        [
          "-p", "--safe-mode", "--strict-mcp-config", "--no-session-persistence",
          "--tools", "Read", "--allowedTools", "Read",
          "--model", MODEL, "--output-format", "json",
          "--json-schema", JSON.stringify(z.toJSONSchema(TASKS[task], { target: "draft-7" })),
        ],
        { cwd: dir, input: `The photos are in the current folder. Read every one first.\n\n${PROMPTS[task]}`, timeout: TIMEOUT_MS },
      ),
    );
    if (reply.is_error) throw new Error(`Claude Code reported a problem: ${String(reply.result).slice(0, 400)}`);
    const model = Object.keys(reply.modelUsage ?? {}).join(", ") || MODEL;
    return { data: TASKS[task].parse(reply.structured_output), model };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
