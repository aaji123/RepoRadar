"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { RepositoryListResult } from "@/db/repositories";
import type { savedSearches } from "@/db/schema";
import type { RepositorySearch } from "@/lib/search";
import { CATEGORIES } from "@/lib/taxonomy";
import { formatDate } from "@/lib/dates";
import { searchToParams, viewPath } from "@/lib/search-url";

type SavedSearch = typeof savedSearches.$inferSelect;

type Props = {
  initialResult: RepositoryListResult;
  search: RepositorySearch;
  facets: { languages: string[]; tags: string[]; maxStars: number };
  initialSavedSearches: SavedSearch[];
};

export function RepositoryBrowser({ initialResult, search, facets, initialSavedSearches }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [items, setItems] = useState(initialResult.items);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [searchName, setSearchName] = useState("");

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const [key, value] of data.entries()) {
      if (typeof value === "string" && value && !(["minQuality", "minStars"].includes(key) && value === "0") && !(key === "seen" && value === "all") && !(key === "sort" && value === "newest")) params.set(key, value);
    }
    router.push(`${pathname}${params.size ? `?${params}` : ""}`);
  }

  async function updateRepository(id: number, update: { bookmarked?: boolean; seen?: boolean }) {
    setPendingId(id);
    setError("");
    try {
      const response = await fetch(`/api/repositories/${id}/state`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw new Error("Could not save your change.");
      const removesBookmark = search.view === "bookmarks" && update.bookmarked === false;
      const removesSeenMatch = update.seen !== undefined && search.seen !== "all" && (search.seen === "seen") !== update.seen;
      setItems((current) => removesBookmark || removesSeenMatch
        ? current.filter((item) => item.id !== id)
        : current.map((item) => item.id === id ? { ...item, ...update } : item));
      if (removesBookmark || removesSeenMatch) router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your change.");
    } finally {
      setPendingId(null);
    }
  }

  async function saveCurrentSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!searchName.trim()) return;
    setError("");
    const response = await fetch("/api/saved-searches", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: searchName, definition: search }),
    });
    if (!response.ok) {
      setError("Could not save this search. Try a different name.");
      return;
    }
    setSearchName("");
    router.refresh();
  }

  async function deleteSavedSearch(id: string) {
    await fetch(`/api/saved-searches/${id}`, { method: "DELETE" });
    router.refresh();
  }

  const currentParams = searchToParams(search);
  const pageHref = (page: number) => `${pathname}?${searchToParams(search, page)}`;

  return (
    <div className="browser-layout">
      <aside className="filter-sidebar">
        <form key={JSON.stringify(search)} onSubmit={applyFilters} className="filter-form">
          <div className="filter-title"><span>Refine results</span><Link href={pathname}>Reset</Link></div>
          <label className="search-field">
            <span>Keyword search</span>
            <input name="q" defaultValue={search.q} placeholder="Search the full index…" type="search" />
          </label>
          <label>
            <span>Category</span>
            <select name="category" defaultValue={search.category ?? ""}>
              <option value="">All categories</option>
              {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <div className="filter-pair">
            <label><span>Language</span><select name="language" defaultValue={search.language ?? ""}><option value="">Any</option>{facets.languages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label><span>Tag</span><select name="tag" defaultValue={search.tag ?? ""}><option value="">Any</option>{facets.tags.map((tag) => <option key={tag}>{tag}</option>)}</select></label>
          </div>
          <div className="filter-pair">
            <label><span>Created after</span><input name="from" type="date" defaultValue={search.from ?? ""} /></label>
            <label><span>Created before</span><input name="to" type="date" defaultValue={search.to ?? ""} /></label>
          </div>
          <label><span>Minimum quality <output>{search.minQuality}</output></span><input name="minQuality" type="range" min="0" max="100" step="5" defaultValue={search.minQuality} /></label>
          <label><span>Minimum stars <output>{search.minStars}</output></span><input name="minStars" type="range" min="0" max={Math.max(1000, facets.maxStars)} step="10" defaultValue={search.minStars} /></label>
          <div className="filter-pair">
            <label><span>Seen status</span><select name="seen" defaultValue={search.seen}><option value="all">All</option><option value="unseen">Unseen</option><option value="seen">Seen</option></select></label>
            <label><span>Sort by</span><select name="sort" defaultValue={search.sort}><option value="newest">Newest</option><option value="quality">Quality</option><option value="stars">Stars</option><option value="language">Language (A–Z)</option></select></label>
          </div>
          <button type="submit" className="button primary full-width">Apply filters</button>
        </form>

        <section className="saved-searches">
          <h2>Saved searches</h2>
          {initialSavedSearches.length === 0 ? <p>Save a useful filter combination for quick access.</p> : (
            <ul>{initialSavedSearches.map((saved) => {
              const href = `${viewPath(saved.definition.view)}?${searchToParams(saved.definition)}`;
              return <li key={saved.id}><Link href={href}>{saved.name}</Link><button type="button" onClick={() => deleteSavedSearch(saved.id)} aria-label={`Delete ${saved.name}`}>×</button></li>;
            })}</ul>
          )}
          <form onSubmit={saveCurrentSearch} className="save-search-form">
            <input value={searchName} onChange={(event) => setSearchName(event.target.value)} placeholder="Name current search" aria-label="Saved search name" maxLength={80} required />
            <button type="submit" className="icon-button" aria-label="Save current search">+</button>
          </form>
        </section>
      </aside>

      <section className="results-panel" aria-live="polite">
        <div className="results-toolbar"><span>{initialResult.total === 0 ? "No matches" : `${(initialResult.page - 1) * initialResult.pageSize + 1}–${Math.min(initialResult.page * initialResult.pageSize, initialResult.total)} of ${initialResult.total}`}</span><span>{search.sort === "newest" ? "Newest first" : search.sort === "quality" ? "Highest quality" : search.sort === "stars" ? "Most stars" : "Language A–Z"}</span></div>
        {error && <p className="error-message" role="alert">{error}</p>}
        {items.length === 0 ? (
          <div className="empty-state"><span className="empty-radar" aria-hidden="true" /><h2>No repositories on this radar</h2><p>Try widening your filters, or run <code>npm run ingest</code> to discover more.</p></div>
        ) : (
          <div className="repository-list">{items.map((repository) => (
            <article className={`repository-card ${repository.seen ? "is-seen" : ""}`} key={repository.id}>
              <div className="repository-card-top">
                <div className="repository-identity">
                  <div className="repository-kicker"><span>{repository.analysis?.category ?? "Other AI"}</span><span>·</span><time>{formatDate(repository.createdAt)}</time>{repository.seen && <span className="seen-label">Seen</span>}</div>
                  <h2><a href={repository.htmlUrl} target="_blank" rel="noreferrer">{repository.fullName}<span aria-hidden="true"> ↗</span></a></h2>
                </div>
                <div className={`quality-score ${repository.isPromising ? "promising" : ""}`}><strong>{repository.qualityScore}</strong><span>quality</span></div>
              </div>
              <p className="repository-summary">{repository.analysis?.summary ?? repository.description ?? "No summary available."}</p>
              <div className="tag-row">{repository.analysis?.tags.map((tag) => <button key={tag} type="button" onClick={() => { const params = new URLSearchParams(currentParams); params.set("tag", tag); router.push(`${pathname}?${params}`); }}>{tag}</button>)}</div>
              <div className="repository-meta"><span>{repository.language ?? "Language not reported"}</span><span>★ {repository.stargazersCount}</span><span>{repository.sourceFileCount} source files</span>{repository.hasTests && <span>Tests</span>}{repository.licenseSpdx && <span>{repository.licenseSpdx}</span>}</div>
              <details className="quality-details"><summary>Why this score?</summary><div>{repository.qualityReasons.components.map((item) => <div className="quality-component" key={item.key}><span>{item.label}<small>{item.reason}</small></span><strong>{item.score}/{item.maxScore}</strong></div>)}</div></details>
              <div className="repository-actions">
                <button type="button" disabled={pendingId === repository.id} className={repository.bookmarked ? "button bookmarked" : "button"} onClick={() => updateRepository(repository.id, { bookmarked: !repository.bookmarked })}>{repository.bookmarked ? "Bookmarked" : "Bookmark"}</button>
                <button type="button" disabled={pendingId === repository.id} className="button subtle" onClick={() => updateRepository(repository.id, { seen: !repository.seen })}>{repository.seen ? "Mark unseen" : "Mark seen"}</button>
              </div>
            </article>
          ))}</div>
        )}
        {initialResult.totalPages > 1 && <nav className="pagination" aria-label="Pagination">{initialResult.page > 1 ? <Link href={pageHref(initialResult.page - 1)}>← Previous</Link> : <span />}<span>Page {initialResult.page} of {initialResult.totalPages}</span>{initialResult.page < initialResult.totalPages ? <Link href={pageHref(initialResult.page + 1)}>Next →</Link> : <span />}</nav>}
      </section>
    </div>
  );
}
