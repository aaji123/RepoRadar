import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { DatabaseConnection } from "@/db/connection";
import { ingestionRunRepositories, ingestionRuns, repositories, repositoryAnalyses, trendingSnapshots } from "@/db/schema";
import { syncRepositorySearch } from "@/db/search-index";
import { analysisCacheKey, MockRepositoryAnalyzer, type AnalyzerInput, type RepositoryAnalyzer } from "@/analysis/analyzer";
import { assessQuality } from "@/analysis/quality";
import { filterRepository } from "./filters";
import type { DiscoveryProvider, RepositoryDetails } from "./github";
import { deriveSignals } from "./signals";
import type { TrendingSettings } from "./settings";
import { emptyIngestionStats, type GitHubRepository, type IngestionStats } from "./types";

export type IngestOptions = {
  connection: DatabaseConnection;
  provider: DiscoveryProvider;
  analyzer?: RepositoryAnalyzer;
  queries: string[];
  start: Date;
  end: Date;
  now?: Date;
  trending?: TrendingSettings;
};

function existingDetails(repository: typeof repositories.$inferSelect): RepositoryDetails {
  return {
    readmeText: repository.readmeText,
    readmeSha: repository.readmeSha,
    treeSha: repository.treeSha,
    treeStatus: repository.treeStatus === "truncated" ? "truncated" : "complete",
    treeTruncated: repository.treeTruncated,
    signals: deriveSignals([]),
    hasSetupInstructions: repository.hasSetupInstructions,
  };
}

export async function ingestRepositories(options: IngestOptions): Promise<{ runId: string; stats: IngestionStats }> {
  const { connection, provider, queries, start, end } = options;
  const { db } = connection;
  const analyzer = options.analyzer ?? new MockRepositoryAnalyzer();
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const runId = randomUUID();
  const stats = emptyIngestionStats();
  db.insert(ingestionRuns).values({
    id: runId,
    startedAt: nowIso,
    status: "running",
    windowStart: start.toISOString(),
    windowEnd: end.toISOString(),
    configuration: queries,
    stats,
  }).run();
  const seen = new Set<number>();

  try {
    for (const query of queries) {
      for await (const { repository: repo, matchedQuery } of provider.discover(query, start, end)) {
        if (seen.has(repo.id)) continue;
        seen.add(repo.id);
        stats.discovered++;
        const eligibility = filterRepository(repo);
        if (!eligibility.eligible) {
          stats.filtered++;
          stats.rejectionReasons[eligibility.reason] = (stats.rejectionReasons[eligibility.reason] ?? 0) + 1;
          continue;
        }
        stats.eligible++;
        await persistRepository(db, repo, matchedQuery, runId, now, stats, provider, analyzer);
      }
    }
    if (options.trending) await ingestTrending(db, provider, analyzer, queries, options.trending, runId, now, stats);
    db.update(ingestionRuns).set({ status: "completed", completedAt: new Date().toISOString(), stats }).where(eq(ingestionRuns.id, runId)).run();
    return { runId, stats };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    db.update(ingestionRuns).set({ status: "failed", completedAt: new Date().toISOString(), stats, error: message }).where(eq(ingestionRuns.id, runId)).run();
    throw error;
  }
}

type Db = DatabaseConnection["db"];

async function persistRepository(
  db: Db,
  repo: GitHubRepository,
  matchedQuery: string,
  runId: string,
  now: Date,
  stats: IngestionStats,
  provider: DiscoveryProvider,
  analyzer: RepositoryAnalyzer,
  mode: "discovery" | "trending" = "discovery",
): Promise<void> {
  const nowIso = now.toISOString();
  const existing = db.select().from(repositories).where(eq(repositories.id, repo.id)).get();
  let details: RepositoryDetails;
  let signals: RepositoryDetails["signals"];
  let treeStatus: "pending" | "complete" | "truncated" | "failed";
  const unchanged = existing && existing.updatedAt === repo.updated_at && existing.pushedAt === repo.pushed_at && ["complete", "truncated"].includes(existing.treeStatus);
  if (unchanged) {
    details = existingDetails(existing);
    signals = {
      sourceFileCount: existing.sourceFileCount,
      configFileCount: existing.configFileCount,
      docsFileCount: existing.docsFileCount,
      exampleFileCount: existing.exampleFileCount,
      testFileCount: existing.testFileCount,
      hasTests: existing.hasTests,
      hasExamples: existing.hasExamples,
      hasCi: existing.hasCi,
    };
    treeStatus = existing.treeStatus;
  } else {
    try {
      details = await provider.getDetails(repo);
      signals = details.signals;
      treeStatus = details.treeStatus;
    } catch {
      stats.failed++;
      details = existing ? existingDetails(existing) : {
        readmeText: null,
        readmeSha: null,
        treeSha: null,
        treeStatus: "complete",
        treeTruncated: false,
        signals: deriveSignals([]),
        hasSetupInstructions: false,
      };
      signals = existing ? {
        sourceFileCount: existing.sourceFileCount,
        configFileCount: existing.configFileCount,
        docsFileCount: existing.docsFileCount,
        exampleFileCount: existing.exampleFileCount,
        testFileCount: existing.testFileCount,
        hasTests: existing.hasTests,
        hasExamples: existing.hasExamples,
        hasCi: existing.hasCi,
      } : details.signals;
      treeStatus = existing?.treeStatus ?? "failed";
    }
  }

  const quality = assessQuality({
    name: repo.name,
    description: repo.description,
    readmeText: details.readmeText,
    sizeKb: repo.size,
    ...signals,
    hasSetupInstructions: details.hasSetupInstructions,
    licenseSpdx: repo.license?.spdx_id ?? null,
    createdAt: repo.created_at,
    pushedAt: repo.pushed_at,
    stargazersCount: repo.stargazers_count,
    now,
  });
  const values = {
    id: repo.id,
    nodeId: repo.node_id,
    owner: repo.owner.login,
    name: repo.name,
    fullName: repo.full_name,
    htmlUrl: repo.html_url,
    description: repo.description,
    language: repo.language,
    topics: repo.topics ?? [],
    stargazersCount: repo.stargazers_count,
    forksCount: repo.forks_count,
    openIssuesCount: repo.open_issues_count,
    sizeKb: repo.size,
    createdAt: repo.created_at,
    updatedAt: repo.updated_at,
    pushedAt: repo.pushed_at,
    defaultBranch: repo.default_branch,
    licenseSpdx: repo.license?.spdx_id ?? null,
    readmeText: details.readmeText,
    readmeSha: details.readmeSha,
    treeSha: details.treeSha,
    treeStatus,
    treeTruncated: details.treeTruncated,
    ...signals,
    hasSetupInstructions: details.hasSetupInstructions,
    qualityScore: quality.total,
    qualityReasons: quality,
    isPromising: quality.isPromising,
    isDiscovery: existing?.isDiscovery || mode === "discovery",
    lastDiscoveredAt: nowIso,
    lastIngestedAt: nowIso,
  };
  const stored = db.insert(repositories).values({ ...values, firstDiscoveredAt: existing?.firstDiscoveredAt ?? nowIso }).onConflictDoUpdate({
    target: repositories.id,
    set: values,
  }).returning().get();
  if (mode === "discovery") {
    if (existing) stats.updated++; else stats.inserted++;
  }

  const analysisInput: AnalyzerInput = {
    name: repo.name,
    fullName: repo.full_name,
    description: repo.description,
    language: repo.language,
    topics: repo.topics ?? [],
    readmeText: details.readmeText,
    readmeSha: details.readmeSha,
    sourceFileCount: signals.sourceFileCount,
    testFileCount: signals.testFileCount,
    exampleFileCount: signals.exampleFileCount,
  };
  const cacheKey = analysisCacheKey(analysisInput, analyzer);
  let analysis = db.select().from(repositoryAnalyses).where(eq(repositoryAnalyses.repositoryId, repo.id)).get();
  if (analysis?.cacheKey === cacheKey) {
    stats.cached++;
  } else {
    stats.analyzed++;
    try {
      const result = await analyzer.analyze(analysisInput);
      analysis = {
        repositoryId: repo.id,
        cacheKey,
        provider: analyzer.provider,
        model: analyzer.model,
        promptVersion: "1",
        ...result,
        analyzedAt: nowIso,
      };
    } catch {
      stats.failed++;
      const fallback = new MockRepositoryAnalyzer();
      const result = await fallback.analyze(analysisInput);
      analysis = {
        repositoryId: repo.id,
        cacheKey: analysisCacheKey(analysisInput, fallback),
        provider: fallback.provider,
        model: fallback.model,
        promptVersion: "1",
        ...result,
        analyzedAt: nowIso,
      };
    }
    db.insert(repositoryAnalyses).values(analysis).onConflictDoUpdate({ target: repositoryAnalyses.repositoryId, set: analysis }).run();
  }

  db.transaction((tx) => {
    syncRepositorySearch(tx as Db, stored, analysis ?? null);
    tx.insert(ingestionRunRepositories).values({ runId, repositoryId: repo.id, matchedQuery, discoveredAt: nowIso }).onConflictDoNothing().run();
  });
}

async function ingestTrending(
  db: Db,
  provider: DiscoveryProvider,
  analyzer: RepositoryAnalyzer,
  queries: string[],
  settings: TrendingSettings,
  runId: string,
  now: Date,
  stats: IngestionStats,
): Promise<void> {
  const activityCutoff = new Date(now.getTime() - settings.activityDays * 86_400_000).toISOString();
  const breakoutCutoff = new Date(now.getTime() - settings.breakoutDays * 86_400_000).toISOString();
  for (const section of ["established", "breakout"] as const) {
    const seen = new Set<number>();
    const qualifier = section === "established"
      ? `stars:>=${settings.establishedMinStars} pushed:>=${activityCutoff}`
      : `stars:>=${settings.breakoutMinStars} created:>=${breakoutCutoff}`;
    for (const query of queries) {
      for await (const { repository: repo, matchedQuery } of provider.searchTrending(`${query} ${qualifier}`)) {
        if (seen.has(repo.id)) continue;
        const matchesSection = section === "established"
          ? repo.stargazers_count >= settings.establishedMinStars && Boolean(repo.pushed_at && repo.pushed_at >= activityCutoff)
          : repo.stargazers_count >= settings.breakoutMinStars && repo.created_at >= breakoutCutoff;
        if (!matchesSection || !filterRepository(repo).eligible) continue;
        seen.add(repo.id);
        stats.trendingDiscovered++;
        const previous = db.select().from(trendingSnapshots).where(and(eq(trendingSnapshots.repositoryId, repo.id), eq(trendingSnapshots.section, section))).orderBy(desc(trendingSnapshots.capturedAt)).limit(1).get();
        await persistRepository(db, repo, matchedQuery, runId, now, stats, provider, analyzer, "trending");
        db.insert(trendingSnapshots).values({
          runId,
          repositoryId: repo.id,
          section,
          stars: repo.stargazers_count,
          growthStars: previous ? Math.max(0, repo.stargazers_count - previous.stars) : 0,
          capturedAt: now.toISOString(),
        }).onConflictDoNothing().run();
        stats.trendingSnapshots++;
      }
    }
  }
}
