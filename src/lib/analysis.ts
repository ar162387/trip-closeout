import { z } from "zod";

const unit = z.number().min(0).max(1);

/** Reading the dashboard photo. */
export const dashSchema = z.object({
  odometer: z.number().int().nonnegative().nullable().describe("Miles on the dashboard, or null if unreadable"),
  fuelEighths: z.number().int().min(0).max(8).nullable().describe("Fuel in eighths, 0 empty to 8 full, or null if unreadable"),
});

/** A second look for damage. The AI never returns prices or totals. */
export const lookSchema = z.object({
  sameCar: z.boolean().describe("False only if the return photos clearly show a different car from the pickup photos"),
  findings: z
    .array(
      z.object({
        photo: z.enum(["front", "rear"]),
        part: z.string().max(80).describe("Part of the car, for example 'rear bumper, right corner'"),
        description: z.string().max(240).describe("One plain sentence saying what is new"),
        confidence: z.enum(["high", "medium", "low"]),
        box: z.object({ x: unit, y: unit, width: unit, height: unit }).describe("Where it is on the RETURN photo, as fractions of width and height from the top left"),
      }),
    )
    .max(8),
  alreadyThere: z.array(z.string().max(200)).max(8).describe("Marks visible in both the pickup and return photos"),
});

export const TASKS = { dash: dashSchema, look: lookSchema } as const;
export type Task = keyof typeof TASKS;
export type Dash = z.infer<typeof dashSchema>;
export type Look = z.infer<typeof lookSchema>;

export interface AiResult<T> {
  data: T;
  model: string;
  ranAt: string;
}
