/**
 * Suggested starter prompts for the Research Copilot empty state.
 * Client-safe constants: keep this module free of server-only imports.
 */

export const SUGGESTED_PROMPTS = [
  "Fully funded tech fellowships open to Cameroonians",
  "What closes in the next 14 days?",
  "What am I missing for this scholarship?",
] as const;

export type SuggestedPrompt = (typeof SUGGESTED_PROMPTS)[number];
