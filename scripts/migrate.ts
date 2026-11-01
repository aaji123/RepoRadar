import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDatabase } from "../src/db/connection";

const connection = createDatabase();
try {
  migrate(connection.db, { migrationsFolder: "drizzle" });
  console.log("Database migrations applied.");
} finally {
  connection.close();
}
