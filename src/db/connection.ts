import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export type AppDatabase = BetterSQLite3Database<typeof schema>;
export type DatabaseConnection = { db: AppDatabase; sqlite: Database.Database; close: () => void };

export function createDatabase(databasePath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "reporadar.sqlite")): DatabaseConnection {
  if (databasePath !== ":memory:") mkdirSync(path.dirname(databasePath), { recursive: true });
  const sqlite = new Database(databasePath);
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  const db = drizzle(sqlite, { schema });
  return { db, sqlite, close: () => sqlite.close() };
}

const globalForDb = globalThis as unknown as { repoRadarConnection?: DatabaseConnection };

export function getDatabase(): DatabaseConnection {
  globalForDb.repoRadarConnection ??= createDatabase();
  return globalForDb.repoRadarConnection;
}
