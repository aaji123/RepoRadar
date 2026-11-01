import type { Metadata } from "next";
import { getDatabase } from "@/db/connection";
import { getWeeklyDigest } from "@/db/digest";
import { formatDate, formatWeek } from "@/lib/dates";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Weekly digest" };

export default function WeeklyDigestPage() {
  const digest = getWeeklyDigest(getDatabase().db);
  if (!digest) return <div className="empty-state"><h1>No ingestion data yet</h1><p>Run <code>npm run ingest</code> or <code>npm run ingest -- --fixture</code> to generate your first digest.</p></div>;
  const maxCategory = Math.max(1, ...digest.categories.map((item) => item.count));
  const maxLanguage = Math.max(1, ...digest.languages.map((item) => item.count));
  return (
    <>
      <section className="digest-hero">
        <div><p className="eyebrow">Weekly intelligence briefing</p><h1>What landed in AI.</h1><p>{formatWeek(new Date(digest.weekStart), new Date(digest.weekEnd))} · Generated from repositories actually returned by your latest successful ingestion.</p></div>
        <div className="digest-run"><strong>Run {digest.run.id.slice(0, 8)}</strong>Ingested {digest.run.completedAt ? formatDate(digest.run.completedAt) : "Unknown"}<br />{digest.runEligibleCount} eligible repositories in this run</div>
      </section>
      <section className="stat-grid" aria-label="Weekly summary">
        <div className="stat-card"><strong>{digest.currentWeekCount}</strong><span>new this week</span></div>
        <div className="stat-card"><strong>{digest.promisingCount}</strong><span>promising projects</span></div>
        <div className="stat-card"><strong>{digest.averageQuality}</strong><span>average quality score</span></div>
        <div className="stat-card"><strong>{digest.categories.length}</strong><span>active categories</span></div>
      </section>
      <div className="digest-grid">
        <section className="digest-section"><h2>Categories on the radar</h2>{digest.categories.length ? digest.categories.map((item) => <div className="breakdown-row" key={item.label}><span>{item.label}</span><div className="breakdown-bar"><span style={{ width: `${item.count / maxCategory * 100}%` }} /></div><strong>{item.count}</strong></div>) : <p>No repositories from the current week in this run.</p>}</section>
        <section className="digest-section"><h2>Languages in use</h2>{digest.languages.length ? digest.languages.map((item) => <div className="breakdown-row" key={item.label}><span>{item.label}</span><div className="breakdown-bar"><span style={{ width: `${item.count / maxLanguage * 100}%` }} /></div><strong>{item.count}</strong></div>) : <p>No language data for this week.</p>}</section>
        <section className="digest-section"><h2>Trending movers</h2>{digest.trendingMovers.length ? digest.trendingMovers.map(({ repository, snapshot }) => <div className="digest-repo" key={repository.id}><div><a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.fullName} ↗</a><p>{snapshot.stars.toLocaleString()} current stars</p></div><strong>+{snapshot.growthStars.toLocaleString()}</strong></div>) : <p>Star growth appears after a second trending snapshot.</p>}</section>
        <section className="digest-section"><h2>New breakout highlights</h2>{digest.breakoutHighlights.length ? digest.breakoutHighlights.map(({ repository, analysis, snapshot }) => <div className="digest-repo" key={repository.id}><div><a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.fullName} ↗</a><p>{analysis?.summary ?? repository.description}</p></div><strong>★ {snapshot.stars.toLocaleString()}</strong></div>) : <p>No breakouts met the configured threshold in this run.</p>}</section>
        <section className="digest-section" style={{ gridColumn: "1 / -1" }}><h2>Highest-scoring discoveries</h2>{digest.topRepositories.length ? digest.topRepositories.map(({ repository, analysis }) => <div className="digest-repo" key={repository.id}><div><a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.fullName} ↗</a><p>{analysis?.summary ?? repository.description}</p></div><strong>{repository.qualityScore}/100</strong></div>) : <p>Try a new ingestion run to populate this briefing.</p>}</section>
      </div>
    </>
  );
}
