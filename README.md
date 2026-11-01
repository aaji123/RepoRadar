# RepoRadar

RepoRadar is a local-first personal dashboard for discovering newly created public AI repositories on GitHub. It keeps the complete eligible result set from your configured searches, explains quality scores, and stores bookmarks, seen status, and saved searches locally.

## Quick start

Prerequisite: a supported Node.js LTS release with npm.

```sh
npm run setup
```

That single command installs dependencies, migrates `data/reporadar.sqlite`, and seeds six clearly marked fixture repositories. No API credentials are required. Then run:

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The default view shows repositories created in the current Monday-start UTC week. Full Index retains all eligible discoveries; Promising applies the quality gates below.

For a production-local run, use `npm run build` followed by `npm start`.

## Ingestion

Run live GitHub discovery manually:

```sh
npm run ingest
```

The default window is the rolling seven days configured in `config/discovery.json`. GitHub's official Search API is used with public, non-fork, non-archived qualifiers. Results are paginated, saturated searches are recursively split into smaller time windows, and repositories are deduplicated by GitHub repository ID. A second run updates metadata without creating duplicates or resetting personal state.

Set `GITHUB_TOKEN` in the environment or in `.env.local` to increase API rate limits. RepoRadar never prints the token. Live discovery can be slow without a token because each new repository needs README and file-tree inspection.

To ingest the bundled fixtures through the same pipeline:

```sh
npm run ingest -- --fixture
```

To backfill an explicit UTC date range:

```sh
npm run ingest -- --from 2026-06-01 --to 2026-06-07
```

Edit `config/discovery.json` to change the AI topics/keywords or lookback. RepoRadar aims to cover all eligible results returned by those searches; it does not crawl all of GitHub. Search indexing lag, API errors, or a search window that remains above GitHub's 1,000-result ceiling at one-hour resolution can still prevent completeness. Such failures are recorded as failed runs rather than silently reported as complete.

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

The Weekly Digest uses only repositories linked to the latest successful ingestion run, then selects those created in the current UTC week. It reports run totals, category/language breakdowns, average quality, and the highest-scoring discoveries. Failed or stale runs are not presented as fresh successful data.

Bookmarks, seen/unseen state, and named search/filter/sort combinations are stored in SQLite and survive application restarts and re-ingestion. There are no accounts, external state services, scheduling, email delivery, semantic search, or recommendation algorithms.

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

Tests use temporary SQLite databases and cover discovery parsing, eligibility filters, deduplication, metadata updates, analysis, quality scoring, FTS search, filters/sorting/pagination, restart persistence, and digest correctness. Fixture timestamps are materialized relative to seeding time so the initial This Week view remains useful.
