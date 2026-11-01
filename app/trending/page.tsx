import type { Metadata } from "next";
import { getDatabase } from "@/db/connection";
import { getTrendingRepositories } from "@/db/trending";
import { TrendingBrowser } from "@/components/trending-browser";
import { formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Trending" };

export default function TrendingPage() {
  const data = getTrendingRepositories(getDatabase().db);
  if (!data) return <div className="empty-state"><h1>No trending snapshots yet</h1><p>Run <code>npm run ingest</code> or <code>npm run ingest -- --fixture</code> to discover established and breakout AI repositories.</p></div>;
  return (
    <>
      <section className="page-heading">
        <div><p className="eyebrow">Beyond this week</p><h1>AI with momentum.</h1><p className="heading-description">Established projects and new breakouts, ranked by current stars plus growth since the previous snapshot. Star growth is weighted 10× in the ranking.</p></div>
        <div className="result-summary"><strong>{data.established.length + data.breakout.length}</strong><span>snapshot {formatDate(data.capturedAt)}</span></div>
      </section>
      <TrendingBrowser initialData={data} />
    </>
  );
}
