import { z } from "zod";
import { CATEGORIES } from "./taxonomy";

export const searchDefinitionSchema = z.object({
  q: z.string().max(200).default(""),
  category: z.enum(CATEGORIES).optional(),
  tag: z.string().max(80).optional(),
  language: z.string().max(80).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  minQuality: z.number().int().min(0).max(100).default(0),
  minStars: z.number().int().min(0).max(100_000_000).default(0),
  seen: z.enum(["all", "seen", "unseen"]).default("all"),
  sort: z.enum(["newest", "quality", "stars", "language"]).default("newest"),
  view: z.enum(["week", "index", "promising", "bookmarks"]).default("week"),
});

export type SearchDefinition = z.infer<typeof searchDefinitionSchema>;
export type RepositorySearch = SearchDefinition & { page: number; pageSize: number };

export function parseSearchParams(params: URLSearchParams): RepositorySearch {
  const numberValue = (key: string, fallback: number) => {
    const value = params.get(key);
    return value === null || value === "" ? fallback : Number(value);
  };
  const parsed = searchDefinitionSchema.parse({
    q: params.get("q") ?? "",
    category: params.get("category") || undefined,
    tag: params.get("tag") || undefined,
    language: params.get("language") || undefined,
    from: params.get("from") || undefined,
    to: params.get("to") || undefined,
    minQuality: numberValue("minQuality", 0),
    minStars: numberValue("minStars", 0),
    seen: params.get("seen") || "all",
    sort: params.get("sort") || "newest",
    view: params.get("view") || "week",
  });
  return {
    ...parsed,
    page: Math.max(1, Math.floor(numberValue("page", 1))),
    pageSize: Math.min(100, Math.max(1, Math.floor(numberValue("pageSize", 25)))),
  };
}
