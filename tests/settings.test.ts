import { describe, expect, it } from "vitest";
import { discoverySettingsSchema, getDiscoverySettings, saveDiscoverySettings } from "@/discovery/settings";
import { createTestDatabase } from "./helpers";

describe("discovery settings", () => {
  it("validates and persists UI-editable settings", () => {
    const connection = createTestDatabase();
    try {
      const settings = getDiscoverySettings(connection.db);
      const changed = { ...settings, lookbackDays: 30, queries: ["topic:llm", "topic:ai-agents"], trending: { ...settings.trending, breakoutMinStars: 250 } };
      saveDiscoverySettings(connection.db, changed);
      expect(getDiscoverySettings(connection.db)).toEqual(changed);
      expect(discoverySettingsSchema.safeParse({ ...changed, queries: [] }).success).toBe(false);
      expect(discoverySettingsSchema.safeParse({ ...changed, trending: { ...changed.trending, activityDays: 0 } }).success).toBe(false);
    } finally {
      connection.close();
    }
  });
});
