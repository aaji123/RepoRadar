"use client";

import { useState } from "react";
import type { TrendingData, TrendingRepository } from "@/db/trending";
import { formatDate } from "@/lib/dates";

export function TrendingBrowser({ initialData }: { initialData: TrendingData }) {
  const [data, setData] = useState(initialData);
  const [error, setError] = useState("");

  async function toggleBookmark(repositoryId: number) {
    const current = [...data.established, ...data.breakout].find((item) => item.repository.id === repositoryId);
    if (!current) return;
    const response = await fetch(`/api/repositories/${repositoryId}/state`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookmarked: !current.bookmarked }),
    });
    if (!response.ok) {
      setError("Could not update this bookmark.");
      return;
    }
    setError("");
    setData((previous) => ({
      ...previous,
      established: previous.established.map((item) => item.repository.id === repositoryId ? { ...item, bookmarked: !item.bookmarked } : item),
      breakout: previous.breakout.map((item) => item.repository.id === repositoryId ? { ...item, bookmarked: !item.bookmarked } : item),
    }));
  }

  return (
    <div className="trending-sections">
      {error && <p className="error-message" role="alert">{error}</p>}
      <TrendingSection title="Established & active" description={`${data.established.length} repositories meeting your star and recent-activity thresholds.`} items={data.established} onBookmark={toggleBookmark} />
      <TrendingSection title="New breakouts" description={`${data.breakout.length} recently created repositories showing early adoption.`} items={data.breakout} onBookmark={toggleBookmark} />
    </div>
  );
}

function TrendingSection({ title, description, items, onBookmark }: { title: string; description: string; items: TrendingRepository[]; onBookmark: (id: number) => void }) {
  return (
    <section className="trending-section">
      <div className="trending-section-heading"><div><h2>{title}</h2><p>{description}</p></div><span>{items.length}</span></div>
      {items.length === 0 ? <div className="empty-state"><p>No repositories met these thresholds in the latest successful run.</p></div> : (
        <div className="trending-grid">{items.map(({ repository, analysis, snapshot, bookmarked }) => (
          <article className="trending-card" key={`${snapshot.section}-${repository.id}`}>
            <div className="trending-card-heading"><span>{repository.language ?? "Language not reported"}</span><span>{snapshot.growthStars > 0 ? `+${snapshot.growthStars.toLocaleString()} since last run` : "First/current snapshot"}</span></div>
            <h3><a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.fullName} ↗</a></h3>
            <p>{analysis?.summary ?? repository.description ?? "No description available."}</p>
            <div className="trending-stats"><div><strong>★ {snapshot.stars.toLocaleString()}</strong><span>current stars</span></div><div><strong>+{snapshot.growthStars.toLocaleString()}</strong><span>snapshot growth</span></div><div><strong>{formatDate(repository.pushedAt ?? repository.updatedAt)}</strong><span>last push</span></div></div>
            <div className="repository-actions"><button type="button" className={bookmarked ? "button bookmarked" : "button"} onClick={() => onBookmark(repository.id)}>{bookmarked ? "Bookmarked" : "Bookmark"}</button></div>
          </article>
        ))}</div>
      )}
    </section>
  );
}
