export const CATEGORIES = [
  "LLM Applications",
  "Agents & Automation",
  "Models & Training",
  "AI Infrastructure & MLOps",
  "Data & Evaluation",
  "Multimodal & Generative Media",
  "AI Developer Tools",
  "AI Research",
  "Other AI",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const MAX_TAGS = 5;

export function normalizeTags(tags: string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-")).filter(Boolean))].slice(0, MAX_TAGS);
}
