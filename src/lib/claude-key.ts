// "My API key": calls the Claude API with the key the person entered.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { TASKS, type Dash, type Look, type Task } from "./analysis";
import { PROMPTS } from "./prompts";

const MODEL = "claude-sonnet-5-6";

// authToken is cleared so only the key the person typed is ever used.
const connect = (apiKey: string) => new Anthropic({ apiKey, authToken: null, maxRetries: 1, timeout: 90_000 });

/** A plain message for the person, or null when the problem is not about their key or account. */
export function explainKeyError(error: unknown): string | null {
  if (error instanceof Anthropic.AuthenticationError) return "Claude did not accept that API key. Check it and connect again.";
  if (error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError) return `That API key cannot use ${MODEL}.`;
  if (error instanceof Anthropic.RateLimitError) return "This API key has reached its limit. Wait a little, then try again.";
  if (error instanceof Anthropic.BadRequestError && /credit balance/i.test(error.message)) return "This API account has no credit left.";
  if (error instanceof Anthropic.APIConnectionError) return "Could not reach Claude. Check your internet connection.";
  return null;
}

/** Looks up the model, which checks the key without a paid request. */
export async function keyProblem(apiKey: string): Promise<string | null> {
  try {
    await connect(apiKey).models.retrieve(MODEL);
    return null;
  } catch (error) {
    return explainKeyError(error) ?? "Could not check that API key. Try again.";
  }
}

export async function askWithKey(apiKey: string, task: Task, photos: Record<string, Buffer>): Promise<{ data: Dash | Look; model: string }> {
  const images = Object.entries(photos).flatMap(([name, data]): Anthropic.ContentBlockParam[] => [
    { type: "text", text: `${name}.jpg:` },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: data.toString("base64") } },
  ]);
  const response = await connect(apiKey).messages.parse({
    model: MODEL,
    max_tokens: 16000,
    messages: [{ role: "user", content: [...images, { type: "text", text: PROMPTS[task] }] }],
    output_config: { effort: "medium", format: zodOutputFormat(TASKS[task] as typeof TASKS.look) },
  });
  if (response.stop_reason !== "end_turn") throw new Error(`No usable answer: ${response.stop_reason}`);
  return { data: TASKS[task].parse(response.parsed_output), model: response.model };
}
