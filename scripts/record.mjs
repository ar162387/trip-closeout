// Runs the live photo check on every sample trip and saves the answers for people without Claude Code.
// Uses your own Claude plan through Claude Code. Start the app with `npm run dev` first.
import { writeFile } from "node:fs/promises";
const base = process.argv[2] ?? "http://localhost:3000";
const results = {};
for (const id of ["T-1042", "T-1045", "T-1031"]) {
  results[id] = {};
  for (const task of ["dash", "look"]) {
    const form = new FormData();
    form.append("task", task);
    form.append("via", "plan");
    const res = await fetch(`${base}/api/trips/${id}/analyze`, { method: "POST", body: form });
    const body = await res.json();
    if (!res.ok || body.source !== "live") throw new Error(`${id} ${task}: ${body.error ?? "not a live result"}`);
    results[id][task] = { ...body, source: "saved" };
    console.log(id, task, JSON.stringify(body.data));
  }
}
await writeFile("src/data/saved/results.json", JSON.stringify(results, null, 2) + "\n");
