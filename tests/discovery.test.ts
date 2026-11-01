import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { parseGitHubSearchResponse } from "@/discovery/github";
import { filterRepository } from "@/discovery/filters";
import { ingestRepositories } from "@/discovery/ingest";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";
import { repositories, repositoryPersonalState } from "@/db/schema";
import { createTestDatabase } from "./helpers";

const now = new Date("2026-06-10T12:00:00.000Z");
const fixtures = createFixtureRepositories(now);

describe("GitHub discovery parsing and filtering", () => {
  it("parses repository search responses", () => {
    const result = parseGitHubSearchResponse({ total_count: 1, incomplete_results: false, items: [fixtures[0]] });
    expect(result.items[0].full_name).toBe("reporadar-fixtures/agent-foundry");
    expect(result.items[0].id).toBe(1001);
  });

  it("rejects forks, archived, empty, private, and obvious spam repositories", () => {
    expect(filterRepository({ ...fixtures[0], fork: true })).toEqual({ eligible: false, reason: "fork" });
    expect(filterRepository({ ...fixtures[0], archived: true })).toEqual({ eligible: false, reason: "archived" });
    expect(filterRepository({ ...fixtures[0], size: 0 })).toEqual({ eligible: false, reason: "empty" });
    expect(filterRepository({ ...fixtures[0], private: true })).toEqual({ eligible: false, reason: "not-public" });
    expect(filterRepository(fixtures.at(-1)!)).toEqual({ eligible: false, reason: "obvious-spam" });
  });
});

describe("idempotent ingestion", () => {
  it("deduplicates across queries and runs and preserves personal state", async () => {
    const connection = createTestDatabase();
    try {
      const provider = new FixtureDiscoveryProvider(fixtures);
      const options = { connection, provider, queries: ["topic:ai", "topic:llm"], start: new Date("2026-06-01"), end: now, now };
      const first = await ingestRepositories(options);
      expect(first.stats.inserted).toBe(6);
      expect(first.stats.filtered).toBe(4);
      connection.db.insert(repositoryPersonalState).values({ repositoryId: 1001, bookmarked: true, seen: true, updatedAt: now.toISOString() }).run();

      const second = await ingestRepositories({ ...options, now: new Date("2026-06-10T13:00:00.000Z") });
      expect(second.stats.inserted).toBe(0);
      expect(second.stats.updated).toBe(6);
      expect(second.stats.cached).toBe(6);
      expect(connection.db.select().from(repositories).all()).toHaveLength(6);
      const state = connection.db.select().from(repositoryPersonalState).where(eq(repositoryPersonalState.repositoryId, 1001)).get();
      expect(state).toMatchObject({ bookmarked: true, seen: true });
    } finally {
      connection.close();
    }
  });

  it("updates changed GitHub metadata on re-ingestion", async () => {
    const connection = createTestDatabase();
    try {
      const start = new Date("2026-06-01");
      await ingestRepositories({ connection, provider: new FixtureDiscoveryProvider(fixtures), queries: ["fixture"], start, end: now, now });
      const changed = fixtures.map((repo) => repo.id === 1001 ? { ...repo, description: "Updated agent runtime metadata", stargazers_count: 99 } : repo);
      await ingestRepositories({ connection, provider: new FixtureDiscoveryProvider(changed), queries: ["fixture"], start, end: now, now });
      const repository = connection.db.select().from(repositories).where(eq(repositories.id, 1001)).get();
      expect(repository?.description).toBe("Updated agent runtime metadata");
      expect(repository?.stargazersCount).toBe(99);
      expect(connection.db.select().from(repositories).all()).toHaveLength(6);
    } finally {
      connection.close();
    }
  });
});
