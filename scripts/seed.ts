import { createDatabase } from "../src/db/connection";
import { ingestRepositories } from "../src/discovery/ingest";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";
import { createTrendingFixtureRepositories } from "../fixtures/trending";
import { DEFAULT_DISCOVERY_SETTINGS } from "../src/discovery/settings";

const now = new Date();
const repositories = createFixtureRepositories(now);
const connection = createDatabase();
try {
  const result = await ingestRepositories({
    connection,
    provider: new FixtureDiscoveryProvider(repositories, createTrendingFixtureRepositories(now)),
    queries: ["fixture:seed"],
    start: new Date(now.getTime() - 8 * 86_400_000),
    end: now,
    now,
    trending: DEFAULT_DISCOVERY_SETTINGS.trending,
  });
  console.log(`Seeded ${result.stats.eligible} eligible fixture repositories (${result.stats.inserted} new, ${result.stats.updated} existing).`);
} finally {
  connection.close();
}
