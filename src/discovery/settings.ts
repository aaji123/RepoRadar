import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { AppDatabase } from "@/db/connection";
import { appSettings } from "@/db/schema";

export const trendingSettingsSchema = z.object({
  activityDays: z.number().int().min(1).max(365),
  breakoutDays: z.number().int().min(1).max(90),
  establishedMinStars: z.number().int().min(1).max(1_000_000),
  breakoutMinStars: z.number().int().min(1).max(1_000_000),
});

export const discoverySettingsSchema = z.object({
  lookbackDays: z.number().int().min(1).max(365),
  queries: z.array(z.string().trim().min(1).max(500)).min(1).max(30),
  trending: trendingSettingsSchema,
});

export type TrendingSettings = z.infer<typeof trendingSettingsSchema>;
export type DiscoverySettings = z.infer<typeof discoverySettingsSchema>;

export const DEFAULT_DISCOVERY_SETTINGS: DiscoverySettings = {
  lookbackDays: 7,
  queries: [
    "topic:artificial-intelligence",
    "topic:machine-learning",
    "topic:llm",
    "topic:generative-ai",
    "\"large language model\" in:name,description,readme",
    "\"generative AI\" in:name,description,readme",
    "\"AI agent\" in:name,description,readme",
  ],
  trending: { activityDays: 30, breakoutDays: 30, establishedMinStars: 1000, breakoutMinStars: 100 },
};

const SETTINGS_KEY = "discovery";

export function loadFileDiscoverySettings(): DiscoverySettings {
  try {
    return discoverySettingsSchema.parse(JSON.parse(readFileSync("config/discovery.json", "utf8")));
  } catch {
    return DEFAULT_DISCOVERY_SETTINGS;
  }
}

export function getDiscoverySettings(db: AppDatabase): DiscoverySettings {
  const stored = db.select().from(appSettings).where(eq(appSettings.key, SETTINGS_KEY)).get();
  if (!stored) return loadFileDiscoverySettings();
  return discoverySettingsSchema.parse(stored.value);
}

export function saveDiscoverySettings(db: AppDatabase, settings: DiscoverySettings, now = new Date()): void {
  db.insert(appSettings).values({ key: SETTINGS_KEY, value: settings, updatedAt: now.toISOString() }).onConflictDoUpdate({
    target: appSettings.key,
    set: { value: settings, updatedAt: now.toISOString() },
  }).run();
}
