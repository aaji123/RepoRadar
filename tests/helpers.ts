import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDatabase, type DatabaseConnection } from "@/db/connection";

export function createTestDatabase(): DatabaseConnection {
  const directory = mkdtempSync(path.join(tmpdir(), "reporadar-test-"));
  const connection = createDatabase(path.join(directory, "test.sqlite"));
  migrate(connection.db, { migrationsFolder: path.resolve("drizzle") });
  return connection;
}
