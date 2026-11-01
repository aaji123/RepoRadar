import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Category } from "@/lib/taxonomy";
import type { QualityAssessment } from "@/analysis/quality";
import type { IngestionStats } from "@/discovery/types";
import type { SearchDefinition } from "@/lib/search";

export const repositories = sqliteTable(
  "repositories",
  {
    id: integer("id").primaryKey(),
    nodeId: text("node_id").notNull(),
    owner: text("owner").notNull(),
    name: text("name").notNull(),
    fullName: text("full_name").notNull(),
    htmlUrl: text("html_url").notNull(),
    description: text("description"),
    language: text("language"),
    topics: text("topics", { mode: "json" }).$type<string[]>().notNull().default([]),
    stargazersCount: integer("stargazers_count").notNull().default(0),
    forksCount: integer("forks_count").notNull().default(0),
    openIssuesCount: integer("open_issues_count").notNull().default(0),
    sizeKb: integer("size_kb").notNull().default(0),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
    pushedAt: text("pushed_at"),
    defaultBranch: text("default_branch"),
    licenseSpdx: text("license_spdx"),
    readmeText: text("readme_text"),
    readmeSha: text("readme_sha"),
    treeSha: text("tree_sha"),
    treeStatus: text("tree_status", { enum: ["pending", "complete", "truncated", "failed"] }).notNull().default("pending"),
    treeTruncated: integer("tree_truncated", { mode: "boolean" }).notNull().default(false),
    sourceFileCount: integer("source_file_count").notNull().default(0),
    configFileCount: integer("config_file_count").notNull().default(0),
    docsFileCount: integer("docs_file_count").notNull().default(0),
    exampleFileCount: integer("example_file_count").notNull().default(0),
    testFileCount: integer("test_file_count").notNull().default(0),
    hasTests: integer("has_tests", { mode: "boolean" }).notNull().default(false),
    hasExamples: integer("has_examples", { mode: "boolean" }).notNull().default(false),
    hasSetupInstructions: integer("has_setup_instructions", { mode: "boolean" }).notNull().default(false),
    hasCi: integer("has_ci", { mode: "boolean" }).notNull().default(false),
    qualityScore: integer("quality_score").notNull().default(0),
    qualityReasons: text("quality_reasons", { mode: "json" }).$type<QualityAssessment>().notNull(),
    isPromising: integer("is_promising", { mode: "boolean" }).notNull().default(false),
    isDiscovery: integer("is_discovery", { mode: "boolean" }).notNull().default(true),
    firstDiscoveredAt: text("first_discovered_at").notNull(),
    lastDiscoveredAt: text("last_discovered_at").notNull(),
    lastIngestedAt: text("last_ingested_at").notNull(),
  },
  (table) => [
    uniqueIndex("repositories_full_name_idx").on(table.fullName),
    index("repositories_created_at_idx").on(table.createdAt),
    index("repositories_quality_idx").on(table.qualityScore),
    index("repositories_language_idx").on(table.language),
    index("repositories_stars_idx").on(table.stargazersCount),
  ],
);

export const repositoryAnalyses = sqliteTable("repository_analyses", {
  repositoryId: integer("repository_id").primaryKey().references(() => repositories.id, { onDelete: "cascade" }),
  cacheKey: text("cache_key").notNull().unique(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  promptVersion: text("prompt_version").notNull(),
  summary: text("summary").notNull(),
  category: text("category").$type<Category>().notNull(),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull(),
  analyzedAt: text("analyzed_at").notNull(),
});

export const repositoryPersonalState = sqliteTable("repository_personal_state", {
  repositoryId: integer("repository_id").primaryKey().references(() => repositories.id, { onDelete: "cascade" }),
  bookmarked: integer("bookmarked", { mode: "boolean" }).notNull().default(false),
  seen: integer("seen", { mode: "boolean" }).notNull().default(false),
  bookmarkedAt: text("bookmarked_at"),
  updatedAt: text("updated_at").notNull(),
});

export const savedSearches = sqliteTable("saved_searches", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  definition: text("definition", { mode: "json" }).$type<SearchDefinition>().notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const ingestionRuns = sqliteTable("ingestion_runs", {
  id: text("id").primaryKey(),
  startedAt: text("started_at").notNull(),
  completedAt: text("completed_at"),
  status: text("status", { enum: ["running", "completed", "failed"] }).notNull(),
  windowStart: text("window_start").notNull(),
  windowEnd: text("window_end").notNull(),
  configuration: text("configuration", { mode: "json" }).$type<string[]>().notNull(),
  stats: text("stats", { mode: "json" }).$type<IngestionStats>().notNull(),
  error: text("error"),
});

export const ingestionRunRepositories = sqliteTable(
  "ingestion_run_repositories",
  {
    runId: text("run_id").notNull().references(() => ingestionRuns.id, { onDelete: "cascade" }),
    repositoryId: integer("repository_id").notNull().references(() => repositories.id, { onDelete: "cascade" }),
    matchedQuery: text("matched_query").notNull(),
    discoveredAt: text("discovered_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.runId, table.repositoryId] })],
);

export const trendingSnapshots = sqliteTable(
  "trending_snapshots",
  {
    runId: text("run_id").notNull().references(() => ingestionRuns.id, { onDelete: "cascade" }),
    repositoryId: integer("repository_id").notNull().references(() => repositories.id, { onDelete: "cascade" }),
    section: text("section", { enum: ["established", "breakout"] }).notNull(),
    stars: integer("stars").notNull(),
    growthStars: integer("growth_stars").notNull().default(0),
    capturedAt: text("captured_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.runId, table.repositoryId, table.section] }),
    index("trending_snapshots_section_idx").on(table.section),
  ],
);

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type TrendingSnapshotRow = typeof trendingSnapshots.$inferSelect;
export type RepositoryRow = typeof repositories.$inferSelect;
export type RepositoryAnalysisRow = typeof repositoryAnalyses.$inferSelect;
export type RepositoryRecord = RepositoryRow & {
  analysis: RepositoryAnalysisRow | null;
  bookmarked: boolean;
  seen: boolean;
};
