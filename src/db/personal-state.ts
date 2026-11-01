import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import type { SearchDefinition } from "@/lib/search";
import type { AppDatabase } from "./connection";
import { repositoryPersonalState, savedSearches } from "./schema";

export function updatePersonalState(db: AppDatabase, repositoryId: number, update: { bookmarked?: boolean; seen?: boolean }, now = new Date()) {
  const existing = db.select().from(repositoryPersonalState).where(eq(repositoryPersonalState.repositoryId, repositoryId)).get();
  const bookmarked = update.bookmarked ?? existing?.bookmarked ?? false;
  const values = {
    repositoryId,
    bookmarked,
    seen: update.seen ?? existing?.seen ?? false,
    bookmarkedAt: bookmarked ? existing?.bookmarkedAt ?? now.toISOString() : null,
    updatedAt: now.toISOString(),
  };
  db.insert(repositoryPersonalState).values(values).onConflictDoUpdate({ target: repositoryPersonalState.repositoryId, set: values }).run();
  return values;
}

export function listSavedSearches(db: AppDatabase) {
  return db.select().from(savedSearches).orderBy(asc(savedSearches.name)).all();
}

export function saveSearch(db: AppDatabase, name: string, definition: SearchDefinition, now = new Date()) {
  const values = { name, definition, updatedAt: now.toISOString() };
  return db.insert(savedSearches).values({ id: randomUUID(), ...values, createdAt: now.toISOString() }).onConflictDoUpdate({ target: savedSearches.name, set: values }).returning().get();
}

export function deleteSearch(db: AppDatabase, id: string): boolean {
  return db.delete(savedSearches).where(eq(savedSearches.id, id)).run().changes > 0;
}
