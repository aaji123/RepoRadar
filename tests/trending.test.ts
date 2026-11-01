import { describe, expect, it } from "vitest";
import { ingestRepositories } from "@/discovery/ingest";
import { DEFAULT_DISCOVERY_SETTINGS } from "@/discovery/settings";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";
import { createTrendingFixtureRepositories } from "../fixtures/trending";
import { getTrendingRepositories } from "@/db/trending";
import { listRepositories } from "@/db/repositories";
import { getWeeklyDigest } from "@/db/digest";
import { createTestDatabase } from "./helpers";

const now = new Date("2026-06-10T12:00:00.000Z");
const search = { q: "", minQuality: 0, minStars: 0, seen: "all", sort: "newest", view: "index", page: 1, pageSize: 100 } as const;

describe("trending ingestion", () => {
  it("keeps trending separate from discovery and calculates star growth between snapshots", async () => {
    const connection = createTestDatabase();
    try {
      const discovery = createFixtureRepositories(now);
      const trending = createTrendingFixtureRepositories(now);
      const provider = new FixtureDiscoveryProvider(discovery, trending);
      const options = { connection, queries: ["fixture"], start: new Date("2026-06-01"), end: now, trending: DEFAULT_DISCOVERY_SETTINGS.trending };
      const first = await ingestRepositories({ ...options, provider, now });
      expect(first.stats.trendingDiscovered).toBe(6);
      expect(first.stats.trendingSnapshots).toBe(6);
      expect(first.stats.inserted).toBe(6);
      expect(listRepositories(connection.db, { ...search }, now).total).toBe(6);

      const initial = getTrendingRepositories(connection.db);
      expect(initial?.established).toHaveLength(4);
      expect(initial?.breakout).toHaveLength(2);
      expect(initial?.established[0].snapshot.stars).toBe(12_500);
      expect(initial?.established.every((item) => item.snapshot.growthStars === 0)).toBe(true);

      const later = new Date("2026-06-11T12:00:00.000Z");
      const changed = trending.map((repository) => repository.id === 2001 ? { ...repository, stargazers_count: 13_000 } : repository);
      await ingestRepositories({ ...options, provider: new FixtureDiscoveryProvider(discovery, changed), now: later });
      const current = getTrendingRepositories(connection.db);
      expect(current?.established[0].snapshot).toMatchObject({ stars: 13_000, growthStars: 500 });
      expect(current?.breakout).toHaveLength(2);
      expect(listRepositories(connection.db, { ...search }, later).total).toBe(6);

      const digest = getWeeklyDigest(connection.db, later);
      expect(digest?.trendingMovers[0].repository.id).toBe(2001);
      expect(digest?.breakoutHighlights).toHaveLength(2);
    } finally {
      connection.close();
    }
  });
});
