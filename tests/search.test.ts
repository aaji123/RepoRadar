import { beforeEach, afterEach, describe, expect, it } from "vitest";
import type { DatabaseConnection } from "@/db/connection";
import { ingestRepositories } from "@/discovery/ingest";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";
import { listRepositories } from "@/db/repositories";
import { updatePersonalState } from "@/db/personal-state";
import type { RepositorySearch } from "@/lib/search";
import { createTestDatabase } from "./helpers";

const now = new Date("2026-06-10T12:00:00.000Z");
let connection: DatabaseConnection;

beforeEach(async () => {
  connection = createTestDatabase();
  await ingestRepositories({ connection, provider: new FixtureDiscoveryProvider(createFixtureRepositories(now)), queries: ["fixture"], start: new Date("2026-06-01"), end: now, now });
});

afterEach(() => connection.close());

function search(overrides: Partial<RepositorySearch> = {}): RepositorySearch {
  return { q: "", minQuality: 0, minStars: 0, seen: "all", sort: "newest", view: "week", page: 1, pageSize: 25, ...overrides };
}

describe("repository search", () => {
  it("returns this week's complete eligible index and keeps non-promising work", () => {
    const result = listRepositories(connection.db, search(), now);
    expect(result.total).toBe(3);
    const fullIndex = listRepositories(connection.db, search({ view: "index" }), now);
    expect(fullIndex.total).toBe(6);
    expect(fullIndex.items.some((repository) => !repository.isPromising)).toBe(true);
  });

  it("searches the FTS index and combines category, language, and quality filters", () => {
    const keyword = listRepositories(connection.db, search({ q: "agent" }), now);
    expect(keyword.items.map((repository) => repository.id)).toContain(1001);
    const combined = listRepositories(connection.db, search({ q: "evaluation", language: "Python", minQuality: 65, view: "index" }), now);
    expect(combined.items.map((repository) => repository.id)).toEqual([1002]);
  });

  it("filters Promising, tags, dates, and seen status", () => {
    expect(listRepositories(connection.db, search({ view: "promising" }), now).total).toBe(4);
    expect(listRepositories(connection.db, search({ tag: "dataset", view: "index" }), now).items.map((item) => item.id)).toEqual([1002, 1006]);
    expect(listRepositories(connection.db, search({ from: "2026-06-09", to: "2026-06-09", view: "index" }), now).total).toBeGreaterThan(0);
    updatePersonalState(connection.db, 1001, { seen: true, bookmarked: true });
    expect(listRepositories(connection.db, search({ seen: "seen", view: "index" }), now).items.map((item) => item.id)).toEqual([1001]);
    expect(listRepositories(connection.db, search({ seen: "unseen", view: "index" }), now).total).toBe(5);
    expect(listRepositories(connection.db, search({ view: "bookmarks" }), now).items.map((item) => item.id)).toEqual([1001]);
  });

  it("filters by minimum stars and sorts alphabetically by language", () => {
    const popular = listRepositories(connection.db, search({ minStars: 40, view: "index" }), now);
    expect(popular.items.map((item) => item.id)).toEqual([1001, 1004]);
    expect(listRepositories(connection.db, search({ minStars: 251, view: "index" }), now).total).toBe(0);
    const byLanguage = listRepositories(connection.db, search({ sort: "language", view: "index" }), now);
    expect(byLanguage.items.map((item) => item.language)).toEqual(["Jupyter Notebook", "Python", "Python", "Python", "Rust", "TypeScript"]);
  });

  it("sorts and paginates deterministically", () => {
    const quality = listRepositories(connection.db, search({ sort: "quality", pageSize: 2, view: "index" }), now);
    expect(quality.items).toHaveLength(2);
    expect(quality.items[0].qualityScore).toBeGreaterThanOrEqual(quality.items[1].qualityScore);
    expect(quality.totalPages).toBe(3);
    const second = listRepositories(connection.db, search({ sort: "quality", pageSize: 2, page: 2, view: "index" }), now);
    expect(second.items.some((item) => quality.items.some((first) => first.id === item.id))).toBe(false);
  });
});
