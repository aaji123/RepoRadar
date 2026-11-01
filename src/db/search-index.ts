import { sql } from "drizzle-orm";
import type { AppDatabase } from "./connection";
import type { RepositoryAnalysisRow, RepositoryRow } from "./schema";

export function syncRepositorySearch(db: AppDatabase, repository: RepositoryRow, analysis: RepositoryAnalysisRow | null): void {
  db.run(sql`DELETE FROM repository_search WHERE repository_id = ${repository.id}`);
  db.run(sql`INSERT INTO repository_search (repository_id, full_name, description, readme_text, summary, category, tags)
    VALUES (${repository.id}, ${repository.fullName}, ${repository.description ?? ""}, ${repository.readmeText ?? ""}, ${analysis?.summary ?? ""}, ${analysis?.category ?? ""}, ${JSON.stringify(analysis?.tags ?? [])})`);
}
