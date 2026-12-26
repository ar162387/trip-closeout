import { z } from "zod";

const unit = z.number().min(0).max(1);

/** What the AI is allowed to tell us. It never returns prices or totals. */
export const analysisSchema = z.object({
  odometer: z.number().int().nonnegative().nullable().describe("Miles on the return dashboard, or null if unreadable"),
  fuelEighths: z.number().int().min(0).max(8).nullable().describe("Return fuel in eighths, 0 empty to 8 full, or null if unreadable"),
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

export type Analysis = z.infer<typeof analysisSchema>;
export interface AnalysisResult {
  analysis: Analysis;
  source: "live" | "saved";
  model: string;
  ranAt: string;
}
