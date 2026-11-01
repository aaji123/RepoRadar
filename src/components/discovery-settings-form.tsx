"use client";

import { useState, type FormEvent } from "react";
import type { DiscoverySettings } from "@/discovery/settings";

const presets: Array<{ name: string; queries: string[] }> = [
  { name: "Broad AI", queries: ["topic:artificial-intelligence", "topic:machine-learning", "topic:llm", "topic:generative-ai", "\"large language model\" in:name,description,readme", "\"generative AI\" in:name,description,readme", "\"AI agent\" in:name,description,readme"] },
  { name: "LLMs & agents", queries: ["topic:llm", "topic:ai-agents", "topic:mcp", "\"large language model\" in:name,description,readme", "\"AI agent\" in:name,description,readme"] },
  { name: "ML & research", queries: ["topic:machine-learning", "topic:deep-learning", "topic:ai-research", "topic:neural-network"] },
];

export function DiscoverySettingsForm({ initialSettings }: { initialSettings: DiscoverySettings }) {
  const [settings, setSettings] = useState(initialSettings);
  const [queryText, setQueryText] = useState(initialSettings.queries.join("\n"));
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus("");
    const response = await fetch("/api/settings/discovery", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...settings, queries: queryText.split("\n").map((query) => query.trim()).filter(Boolean) }),
    });
    if (response.ok) {
      setSettings({ ...settings, queries: queryText.split("\n").map((query) => query.trim()).filter(Boolean) });
      setStatus("Saved. Run npm run ingest to use these settings.");
    } else {
      setStatus("Could not save. Check the query list and numeric thresholds.");
    }
    setSaving(false);
  }

  const updateTrending = (key: keyof DiscoverySettings["trending"], value: number) => setSettings((current) => ({ ...current, trending: { ...current.trending, [key]: value } }));

  return (
    <div className="settings-layout">
      <form className="settings-card settings-form" onSubmit={save}>
        <div><h2>New repository discovery</h2><p>Choose the rolling lookback and the AI searches used for both discovery and trending.</p></div>
        <label>Discovery window
          <select value={settings.lookbackDays} onChange={(event) => setSettings({ ...settings, lookbackDays: Number(event.target.value) })}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>
        </label>
        <div><span className="filter-title">Search presets</span><div className="preset-row">{presets.map((preset) => <button type="button" className="button" key={preset.name} onClick={() => setQueryText(preset.queries.join("\n"))}>{preset.name}</button>)}</div></div>
        <label>GitHub queries <span className="heading-description">One complete query fragment per line. Public, non-fork, non-archived qualifiers are added automatically.</span>
          <textarea value={queryText} onChange={(event) => setQueryText(event.target.value)} spellCheck={false} required />
        </label>
        <div><h2>Trending thresholds</h2><p>Established repositories use recent pushes. Breakouts use their creation date.</p></div>
        <div className="settings-grid">
          <label>Established minimum stars<input type="number" min="1" max="1000000" value={settings.trending.establishedMinStars} onChange={(event) => updateTrending("establishedMinStars", Number(event.target.value))} required /></label>
          <label>Breakout minimum stars<input type="number" min="1" max="1000000" value={settings.trending.breakoutMinStars} onChange={(event) => updateTrending("breakoutMinStars", Number(event.target.value))} required /></label>
          <label>Established activity window (days)<input type="number" min="1" max="365" value={settings.trending.activityDays} onChange={(event) => updateTrending("activityDays", Number(event.target.value))} required /></label>
          <label>Breakout creation window (days)<input type="number" min="1" max="90" value={settings.trending.breakoutDays} onChange={(event) => updateTrending("breakoutDays", Number(event.target.value))} required /></label>
        </div>
        <button className="button primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save discovery settings"}</button>
        {status && <p className="settings-status" role="status">{status}</p>}
      </form>
      <aside className="settings-note"><strong>Manual and local by design.</strong><p>Settings do not trigger ingestion or schedule background work. Each run stores its own trending snapshot so star growth can be calculated on the following run.</p><p>Live GitHub searches can be rate-limited. A GitHub token is recommended when using broad queries or long windows.</p></aside>
    </div>
  );
}
