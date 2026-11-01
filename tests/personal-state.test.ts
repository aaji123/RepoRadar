import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { expect, it } from "vitest";
import { createDatabase } from "@/db/connection";
import { ingestRepositories } from "@/discovery/ingest";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";
import { listSavedSearches, saveSearch, updatePersonalState } from "@/db/personal-state";
import type { SearchDefinition } from "@/lib/search";

it("persists bookmarks, seen state, and saved searches across connections", async () => {
  const databasePath = path.join(mkdtempSync(path.join(tmpdir(), "reporadar-restart-")), "state.sqlite");
  const now = new Date("2026-06-10T12:00:00.000Z");
  const first = createDatabase(databasePath);
  migrate(first.db, { migrationsFolder: path.resolve("drizzle") });
  await ingestRepositories({ connection: first, provider: new FixtureDiscoveryProvider(createFixtureRepositories(now)), queries: ["fixture"], start: new Date("2026-06-01"), end: now, now });
  updatePersonalState(first.db, 1001, { bookmarked: true, seen: true });
  const definition: SearchDefinition = { q: "agent", category: "Agents & Automation", minQuality: 65, minStars: 10, seen: "unseen", sort: "quality", view: "promising" };
  saveSearch(first.db, "Agents to evaluate", definition);
  first.close();

  const reopened = createDatabase(databasePath);
  try {
    expect(listSavedSearches(reopened.db)).toHaveLength(1);
    expect(listSavedSearches(reopened.db)[0]).toMatchObject({ name: "Agents to evaluate", definition });
    const state = reopened.sqlite.prepare("SELECT bookmarked, seen FROM repository_personal_state WHERE repository_id = 1001").get();
    expect(state).toEqual({ bookmarked: 1, seen: 1 });
    updatePersonalState(reopened.db, 1001, { seen: false });
    const updated = reopened.sqlite.prepare("SELECT bookmarked, seen FROM repository_personal_state WHERE repository_id = 1001").get();
    expect(updated).toEqual({ bookmarked: 1, seen: 0 });
  } finally {
    reopened.close();
  }
});
