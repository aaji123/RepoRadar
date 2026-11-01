import { readFileSync } from "node:fs";
import { z } from "zod";
import { createDatabase } from "../src/db/connection";
import { ingestRepositories } from "../src/discovery/ingest";
import { GitHubDiscoveryProvider } from "../src/discovery/github";
import { createFixtureRepositories, FixtureDiscoveryProvider } from "../fixtures/repositories";

const configSchema = z.object({ lookbackDays: z.number().int().positive().max(365), queries: z.array(z.string().min(1)).min(1) });
const config = configSchema.parse(JSON.parse(readFileSync("config/discovery.json", "utf8")));
const args = process.argv.slice(2);
const option = (name: string) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const now = new Date();
const end = option("--to") ? new Date(`${option("--to")}T23:59:59.999Z`) : now;
const start = option("--from") ? new Date(`${option("--from")}T00:00:00.000Z`) : new Date(end.getTime() - config.lookbackDays * 86_400_000);
if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new Error("Use a valid date range with --from YYYY-MM-DD --to YYYY-MM-DD");
const connection = createDatabase();
try {
  const provider = args.includes("--fixture") ? new FixtureDiscoveryProvider(createFixtureRepositories(now)) : new GitHubDiscoveryProvider();
  const result = await ingestRepositories({ connection, provider, queries: config.queries, start, end, now });
  console.log(`Ingestion ${result.runId} completed.`);
  console.log(JSON.stringify(result.stats, null, 2));
} finally {
  connection.close();
}
