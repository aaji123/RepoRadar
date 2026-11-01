import type { SearchDefinition } from "./search";

export function searchToParams(search: SearchDefinition, page?: number): URLSearchParams {
  const params = new URLSearchParams();
  if (search.q) params.set("q", search.q);
  if (search.category) params.set("category", search.category);
  if (search.tag) params.set("tag", search.tag);
  if (search.language) params.set("language", search.language);
  if (search.from) params.set("from", search.from);
  if (search.to) params.set("to", search.to);
  if (search.minQuality) params.set("minQuality", String(search.minQuality));
  if (search.minStars) params.set("minStars", String(search.minStars));
  if (search.seen !== "all") params.set("seen", search.seen);
  if (search.sort !== "newest") params.set("sort", search.sort);
  if (page && page > 1) params.set("page", String(page));
  return params;
}

export function viewPath(view: SearchDefinition["view"]): string {
  return view === "week" ? "/" : `/${view}`;
}
