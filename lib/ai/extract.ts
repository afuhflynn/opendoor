import {
  buildExtractionPrompt,
  type RawExtraction,
  rawExtractionSchema,
} from "./extract-schema";
import { generateStructuredWithFallback } from "./provider";

export type ExtractionRun = {
  raw: RawExtraction;
  model: string;
  attempts: number;
};

/**
 * Run structured extraction over scraped markdown. The model has no tools and
 * only returns JSON matching rawExtractionSchema (BUILD_PLAN §10.4).
 */
export async function extractOpportunity(input: {
  url: string;
  markdown: string;
}): Promise<ExtractionRun> {
  const { system, prompt } = buildExtractionPrompt(input);
  const result = await generateStructuredWithFallback({
    task: "extraction",
    schema: rawExtractionSchema,
    system,
    prompt,
  });
  return {
    raw: result.object,
    model: result.model,
    attempts: result.attempts,
  };
}
