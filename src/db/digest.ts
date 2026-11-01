import { and, desc, eq } from "drizzle-orm";
import { getWeekBounds } from "@/lib/dates";
import type { AppDatabase } from "./connection";
import { getTrendingRepositories, type TrendingRepository } from "./trending";
import { ingestionRunRepositories, ingestionRuns, repositories, repositoryAnalyses, type RepositoryAnalysisRow, type RepositoryRow } from "./schema";
type IngestionRun = typeof ingestionRuns.$inferSelect;

export type WeeklyDigest = {
  run: IngestionRun;
  weekStart: string;
  weekEnd: string;
  runEligibleCount: number;
  currentWeekCount: number;
  promisingCount: number;
  averageQuality: number;
  categories: Array<{ label: string; count: number }>;
  languages: Array<{ label: string; count: number }>;
  topRepositories: Array<{ repository: RepositoryRow; analysis: RepositoryAnalysisRow | null }>;
  trendingMovers: TrendingRepository[];
  breakoutHighlights: TrendingRepository[];
};

export function getWeeklyDigest(db: AppDatabase, now = new Date()): WeeklyDigest | null {
  const run = db.select().from(ingestionRuns).where(eq(ingestionRuns.status, "completed")).orderBy(desc(ingestionRuns.completedAt)).get();
  if (!run) return null;
  const rows = db.select({ repository: repositories, analysis: repositoryAnalyses }).from(ingestionRunRepositories)
    .innerJoin(repositories, eq(ingestionRunRepositories.repositoryId, repositories.id))
    .leftJoin(repositoryAnalyses, eq(repositories.id, repositoryAnalyses.repositoryId))
    .where(and(eq(ingestionRunRepositories.runId, run.id), eq(repositories.isDiscovery, true)))
    .orderBy(desc(repositories.qualityScore), desc(repositories.createdAt))
    .all();
  const { start, end } = getWeekBounds(now);
  const current = rows.filter((row) => row.repository.createdAt >= start.toISOString() && row.repository.createdAt < end.toISOString());
  const breakdown = (values: string[]) => {
    const counts = new Map<string, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  };
  const trending = getTrendingRepositories(db, run.id);
  return {
    run,
    weekStart: start.toISOString(),
    weekEnd: end.toISOString(),
    runEligibleCount: rows.length,
    currentWeekCount: current.length,
    promisingCount: current.filter((row) => row.repository.isPromising).length,
    averageQuality: current.length ? Math.round(current.reduce((sum, row) => sum + row.repository.qualityScore, 0) / current.length) : 0,
    categories: breakdown(current.map((row) => row.analysis?.category ?? "Other AI")),
    languages: breakdown(current.map((row) => row.repository.language ?? "Not reported")),
    topRepositories: current.slice(0, 6),
    trendingMovers: trending?.established.filter((item) => item.snapshot.growthStars > 0).sort((a, b) => b.snapshot.growthStars - a.snapshot.growthStars).slice(0, 5) ?? [],
    breakoutHighlights: trending?.breakout.slice(0, 5) ?? [],
  };
}
