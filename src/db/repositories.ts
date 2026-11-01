import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { getWeekBounds } from "@/lib/dates";
import type { RepositorySearch } from "@/lib/search";
import type { AppDatabase } from "./connection";
import { repositories, repositoryAnalyses, repositoryPersonalState, type RepositoryRecord } from "./schema";

function ftsQuery(input: string): string | null {
  const terms = input.trim().split(/\s+/).filter((term) => /[\p{L}\p{N}]/u.test(term)).slice(0, 12);
  if (!terms.length) return null;
  return terms.map((term) => `"${term.replaceAll('"', '""')}"*`).join(" AND ");
}

function buildWhere(search: RepositorySearch, now: Date): SQL | undefined {
  const conditions: SQL[] = [];
  if (["week", "index", "promising"].includes(search.view)) conditions.push(eq(repositories.isDiscovery, true));
  if (search.view === "week") {
    const { start, end } = getWeekBounds(now);
    conditions.push(sql`${repositories.createdAt} >= ${start.toISOString()}`, sql`${repositories.createdAt} < ${end.toISOString()}`);
  }
  if (search.view === "promising") conditions.push(eq(repositories.isPromising, true));
  if (search.view === "bookmarks") conditions.push(sql`coalesce(${repositoryPersonalState.bookmarked}, false) = true`);
  const query = ftsQuery(search.q);
  if (query) conditions.push(sql`EXISTS (SELECT 1 FROM repository_search WHERE repository_search.repository_id = ${repositories.id} AND repository_search MATCH ${query})`);
  if (search.category) conditions.push(eq(repositoryAnalyses.category, search.category));
  if (search.language) conditions.push(eq(repositories.language, search.language));
  if (search.tag) conditions.push(sql`EXISTS (SELECT 1 FROM json_each(${repositoryAnalyses.tags}) WHERE json_each.value = ${search.tag})`);
  if (search.from) conditions.push(sql`${repositories.createdAt} >= ${`${search.from}T00:00:00.000Z`}`);
  if (search.to) {
    const end = new Date(`${search.to}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    conditions.push(sql`${repositories.createdAt} < ${end.toISOString()}`);
  }
  if (search.minQuality > 0) conditions.push(sql`${repositories.qualityScore} >= ${search.minQuality}`);
  if (search.minStars > 0) conditions.push(sql`${repositories.stargazersCount} >= ${search.minStars}`);
  if (search.seen === "seen") conditions.push(sql`coalesce(${repositoryPersonalState.seen}, false) = true`);
  if (search.seen === "unseen") conditions.push(sql`coalesce(${repositoryPersonalState.seen}, false) = false`);
  return conditions.length ? and(...conditions) : undefined;
}

export type RepositoryListResult = {
  items: RepositoryRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function listRepositories(db: AppDatabase, search: RepositorySearch, now = new Date()): RepositoryListResult {
  const where = buildWhere(search, now);
  const order = search.sort === "quality"
    ? [desc(repositories.qualityScore), desc(repositories.createdAt), asc(repositories.id)]
    : search.sort === "stars"
      ? [desc(repositories.stargazersCount), desc(repositories.createdAt), asc(repositories.id)]
      : search.sort === "language"
        ? [sql`case when ${repositories.language} is null then 1 else 0 end`, sql`lower(${repositories.language})`, desc(repositories.createdAt), asc(repositories.id)]
        : [desc(repositories.createdAt), asc(repositories.id)];
  const rows = db.select({
    repository: repositories,
    analysis: repositoryAnalyses,
    bookmarked: sql<boolean>`coalesce(${repositoryPersonalState.bookmarked}, false)`,
    seen: sql<boolean>`coalesce(${repositoryPersonalState.seen}, false)`,
  }).from(repositories)
    .leftJoin(repositoryAnalyses, eq(repositories.id, repositoryAnalyses.repositoryId))
    .leftJoin(repositoryPersonalState, eq(repositories.id, repositoryPersonalState.repositoryId))
    .where(where)
    .orderBy(...order)
    .limit(search.pageSize)
    .offset((search.page - 1) * search.pageSize)
    .all();
  const count = db.select({ count: sql<number>`count(*)` }).from(repositories)
    .leftJoin(repositoryAnalyses, eq(repositories.id, repositoryAnalyses.repositoryId))
    .leftJoin(repositoryPersonalState, eq(repositories.id, repositoryPersonalState.repositoryId))
    .where(where)
    .get()?.count ?? 0;
  return {
    items: rows.map((row) => ({ ...row.repository, analysis: row.analysis, bookmarked: Boolean(row.bookmarked), seen: Boolean(row.seen) })),
    total: count,
    page: search.page,
    pageSize: search.pageSize,
    totalPages: Math.max(1, Math.ceil(count / search.pageSize)),
  };
}

export function getFilterFacets(db: AppDatabase): { languages: string[]; tags: string[]; maxStars: number } {
  const languages = db.selectDistinct({ language: repositories.language }).from(repositories).where(sql`${repositories.language} is not null`).orderBy(asc(repositories.language)).all()
    .flatMap((row) => row.language ? [row.language] : []);
  const tags = db.all<{ tag: string }>(sql`SELECT DISTINCT json_each.value AS tag FROM repository_analyses, json_each(repository_analyses.tags) ORDER BY tag`).map((row) => row.tag);
  const maxStars = db.select({ maximum: sql<number>`coalesce(max(${repositories.stargazersCount}), 0)` }).from(repositories).get()?.maximum ?? 0;
  return { languages, tags, maxStars };
}
