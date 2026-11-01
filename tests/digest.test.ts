import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { ingestRepositories } from "@/discovery/ingest";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";
import { getWeeklyDigest } from "@/db/digest";
import { ingestionRuns } from "@/db/schema";
import { createTestDatabase } from "./helpers";

describe("weekly digest", () => {
  it("uses the latest successful run's actual current-week repositories", async () => {
    const connection = createTestDatabase();
    const now = new Date("2026-06-10T12:00:00.000Z");
    try {
      const fixtures = createFixtureRepositories(now);
      await ingestRepositories({ connection, provider: new FixtureDiscoveryProvider(fixtures), queries: ["all"], start: new Date("2026-06-01"), end: now, now });
      await ingestRepositories({ connection, provider: new FixtureDiscoveryProvider([fixtures[0]]), queries: ["latest"], start: new Date("2026-06-01"), end: now, now: new Date("2026-06-10T13:00:00.000Z") });
      const digest = getWeeklyDigest(connection.db, now);
      expect(digest).toMatchObject({ runEligibleCount: 1, currentWeekCount: 1, promisingCount: 1 });
      expect(digest?.topRepositories[0].repository.id).toBe(1001);
      expect(digest?.categories).toEqual([{ label: "Agents & Automation", count: 1 }]);

      connection.db.update(ingestionRuns).set({ status: "failed", completedAt: "2026-06-10T14:00:00.000Z" }).where(eq(ingestionRuns.id, digest!.run.id)).run();
      expect(getWeeklyDigest(connection.db, now)?.runEligibleCount).toBe(6);
    } finally {
      connection.close();
    }
  });
});
