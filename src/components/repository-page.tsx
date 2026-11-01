import { getDatabase } from "@/db/connection";
import { getFilterFacets, listRepositories } from "@/db/repositories";
import { listSavedSearches } from "@/db/personal-state";
import { repositorySearchFromParams, type RawSearchParams } from "@/lib/server-search";
import type { SearchDefinition } from "@/lib/search";
import { RepositoryBrowser } from "./repository-browser";

const copy: Record<SearchDefinition["view"], { eyebrow: string; title: string; description: string }> = {
  week: { eyebrow: "Your weekly radar", title: "New in AI, this week.", description: "A complete local index of eligible repositories returned by your discovery searches—not just the highlights." },
  index: { eyebrow: "Everything discovered", title: "The full index.", description: "Browse every eligible repository retained from your ingestion runs, including those outside the Promising view." },
  promising: { eyebrow: "Signal over noise", title: "Promising projects.", description: "Substantive, well-documented work rises here. Stars matter less than implementation, examples, tests, and activity." },
  bookmarks: { eyebrow: "Your shortlist", title: "Saved for later.", description: "Repositories you have bookmarked, stored locally and preserved across ingestion runs." },
};

export async function RepositoryPage({ view, searchParams }: { view: SearchDefinition["view"]; searchParams: RawSearchParams }) {
  const search = repositorySearchFromParams(searchParams, view);
  const { db } = getDatabase();
  const result = listRepositories(db, search);
  const facets = getFilterFacets(db);
  const savedSearches = listSavedSearches(db);
  const text = copy[view];
  return (
    <>
      <section className="page-heading">
        <div>
          <p className="eyebrow">{text.eyebrow}</p>
          <h1>{text.title}</h1>
          <p className="heading-description">{text.description}</p>
        </div>
        <div className="result-summary"><strong>{result.total}</strong><span>repositories</span></div>
      </section>
      <RepositoryBrowser key={JSON.stringify(search)} initialResult={result} search={search} facets={facets} initialSavedSearches={savedSearches} />
    </>
  );
}
