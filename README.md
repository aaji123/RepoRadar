# RepoRadar

RepoRadar is a local-first personal dashboard for discovering newly created public AI repositories and tracking established or breakout AI projects on GitHub. It keeps the complete eligible result set from configured discovery searches, explains quality scores, records trending star snapshots, and stores bookmarks, seen status, settings, and saved searches locally.

## Quick start

Prerequisite: a supported Node.js LTS release with npm.

```sh
npm run setup
```

That single command installs dependencies, migrates `data/reporadar.sqlite`, and seeds six discovery fixtures plus six established/breakout trending fixtures. No API credentials are required. Then run:

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The default view shows repositories created in the current Monday-start UTC week. Full Index retains eligible new discoveries; Promising applies the quality gates below. Trending is a separate view for established active projects and new breakouts. Settings provides discovery presets, a query editor, and threshold controls.

For a production-local run, use `npm run build` followed by `npm start`.

## Ingestion

Run live GitHub discovery manually:

```sh
npm run ingest
```

The default window is the rolling seven days configured in Settings or `config/discovery.json`. GitHub's official Search API is used with public, non-fork, non-archived qualifiers. Results are paginated, saturated discovery searches are recursively split into smaller time windows, and repositories are deduplicated by GitHub repository ID. A second run updates metadata without creating duplicates or resetting personal state.

The same command also refreshes two star-ranked trending searches per configured AI query: established repositories (1,000+ stars and pushed within 30 days by default) and breakouts (created within 30 days with 100+ stars by default). Trending returns up to 100 results per query, stores snapshots, and ranks repositories by current stars plus 10× star growth since the previous snapshot. First snapshots have no growth history and fall back to current stars. Trending-only repositories do not enter Full Index.

Set `GITHUB_TOKEN` in the environment or in `.env.local` to increase API rate limits. RepoRadar never prints the token. Live discovery and trending can be slow without a token because each new repository needs README and file-tree inspection.

To ingest the bundled fixtures through the same pipeline:

```sh
npm run ingest -- --fixture
```

To backfill an explicit UTC date range:

```sh
npm run ingest -- --from 2026-06-01 --to 2026-06-07
```

Use Settings to edit queries, lookback, and trending thresholds. Settings saved in the app take precedence over the file defaults. RepoRadar aims to cover all eligible results returned by configured new-discovery searches; it does not crawl all of GitHub. Search indexing lag, API errors, or a search window that remains above GitHub's 1,000-result ceiling at one-hour resolution can still prevent completeness. Such failures are recorded as failed runs rather than silently reported as complete.

## Analysis and quality

The default `MockRepositoryAnalyzer` generates deterministic summaries, categories, and up to five tags. It needs no credentials and is used in automated tests. To use an OpenAI-compatible chat-completions endpoint, set:

- `LLM_API_KEY`
- `LLM_MODEL`
- `LLM_BASE_URL` (optional; defaults to `https://api.openai.com/v1`)

The analyzer interface isolates the provider. Successful results are cached from stable repository inputs, model, and prompt version. README text is bounded and treated as untrusted data, never as instructions. Invalid provider output falls back to deterministic analysis.

Quality is deterministic and shown per repository:

| Signal | Maximum |
| --- | ---: |
| Documentation | 25 |
| Substantive implementation | 30 |
| Examples and setup | 15 |
| Active development | 10 |
| Tests | 10 |
| License | 5 |
| Popularity | 5 |

Promising requires at least 65 overall, 12 documentation points, and 15 implementation points. Tutorial/boilerplate signals reduce implementation credit. Stars cannot compensate for missing substance. These heuristics prioritize review; they are not absolute judgments of project quality.

## Weekly digest and personal state

The Weekly Digest uses only repositories linked to the latest successful ingestion run, then selects new discoveries created in the current UTC week. It reports run totals, category/language breakdowns, average quality, highest-scoring discoveries, established Trending movers, and new breakout highlights. Failed or stale runs are not presented as fresh successful data.

Bookmarks, seen/unseen state, discovery settings, and named search/filter/sort combinations are stored in SQLite and survive application restarts and re-ingestion. Minimum-quality and minimum-stars sliders update their displayed values continuously while sliding. There are no accounts, external state services, scheduling, email delivery, semantic search, or personalized recommendation algorithms.

The database is `data/reporadar.sqlite` by default. Set `DATABASE_PATH` to use another local file. Back up that file to preserve both the index and personal state. Stop the app before replacing it during a restore.

## Development commands

```sh
npm run dev         # development server
npm run ingest      # live ingestion
npm run db:migrate  # apply migrations
npm run db:seed     # idempotent fixture seed
npm test            # Vitest unit/integration tests
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run build       # production build
npm start           # serve the production build
```

Tests use temporary SQLite databases and cover discovery parsing, eligibility filters, deduplication, metadata updates, analysis, quality scoring, FTS search, filters/sorting/pagination, settings persistence, trending snapshots and growth, restart persistence, and digest correctness. Fixture timestamps are materialized relative to seeding time so the initial views remain useful.
