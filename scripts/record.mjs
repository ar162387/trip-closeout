// Runs the live photo check on every sample trip and saves the answers for people without Claude Code.
// Start the app with LIVE_AI=1 first.
import { writeFile } from "node:fs/promises";
const base = process.argv[2] ?? "http://localhost:3000";
const results = {};
for (const id of ["T-1042", "T-1045", "T-1031"]) {
  const res = await fetch(`${base}/api/trips/${id}/analyze`, { method: "POST", body: new FormData() });
  const body = await res.json();
  if (!res.ok || body.source !== "live") throw new Error(`${id}: ${body.error ?? "live check is off"}`);
  results[id] = { ...body, source: "saved" };
  console.log(id, JSON.stringify(body.analysis, null, 1));
}
await writeFile("src/data/saved/results.json", JSON.stringify(results, null, 2) + "\n");
