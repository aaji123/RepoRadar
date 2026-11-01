import { parseSearchParams, type RepositorySearch } from "./search";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function repositorySearchFromParams(params: RawSearchParams, view: RepositorySearch["view"]): RepositorySearch {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") searchParams.set(key, value);
  }
  searchParams.set("view", view);
  return parseSearchParams(searchParams);
}
