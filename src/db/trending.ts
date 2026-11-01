import { desc, eq } from "drizzle-orm";
import type { AppDatabase } from "./connection";
import { ingestionRuns, repositories, repositoryAnalyses, repositoryPersonalState, trendingSnapshots, type RepositoryAnalysisRow, type RepositoryRow, type TrendingSnapshotRow } from "./schema";

export type TrendingRepository = {
  repository: RepositoryRow;
  analysis: RepositoryAnalysisRow | null;
  snapshot: TrendingSnapshotRow;
  bookmarked: boolean;
};

export type TrendingData = {
  runId: string;
  capturedAt: string;
  established: TrendingRepository[];
  breakout: TrendingRepository[];
};

export function getTrendingRepositories(db: AppDatabase, runId?: string): TrendingData | null {
  const latest = runId
    ? db.select({ runId: trendingSnapshots.runId, capturedAt: trendingSnapshots.capturedAt }).from(trendingSnapshots).where(eq(trendingSnapshots.runId, runId)).orderBy(desc(trendingSnapshots.capturedAt)).limit(1).get()
    : db.select({ runId: trendingSnapshots.runId, capturedAt: trendingSnapshots.capturedAt }).from(trendingSnapshots)
      .innerJoin(ingestionRuns, eq(trendingSnapshots.runId, ingestionRuns.id))
      .where(eq(ingestionRuns.status, "completed"))
      .orderBy(desc(trendingSnapshots.capturedAt))
      .limit(1)
      .get();
  if (!latest) return null;
  const rows = db.select({
    repository: repositories,
    analysis: repositoryAnalyses,
    snapshot: trendingSnapshots,
    bookmarked: repositoryPersonalState.bookmarked,
  }).from(trendingSnapshots)
    .innerJoin(repositories, eq(trendingSnapshots.repositoryId, repositories.id))
    .leftJoin(repositoryAnalyses, eq(repositories.id, repositoryAnalyses.repositoryId))
    .leftJoin(repositoryPersonalState, eq(repositories.id, repositoryPersonalState.repositoryId))
    .where(eq(trendingSnapshots.runId, latest.runId))
    .all();
  const items = rows.map((row) => ({ ...row, bookmarked: Boolean(row.bookmarked) }));
  const rank = (a: TrendingRepository, b: TrendingRepository) =>
    (b.snapshot.stars + b.snapshot.growthStars * 10) - (a.snapshot.stars + a.snapshot.growthStars * 10) || b.snapshot.stars - a.snapshot.stars;
  return {
    ...latest,
    established: items.filter((item) => item.snapshot.section === "established").sort(rank),
    breakout: items.filter((item) => item.snapshot.section === "breakout").sort(rank),
  };
}
