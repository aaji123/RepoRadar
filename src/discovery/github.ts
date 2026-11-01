import { z } from "zod";
import type { DiscoveryResult, GitHubRepository } from "./types";
import { deriveSignals, hasSetupInstructions, type RepositorySignals } from "./signals";

const repositorySchema = z.object({
  id: z.number().int(),
  node_id: z.string(),
  name: z.string(),
  full_name: z.string(),
  owner: z.object({ login: z.string() }).passthrough(),
  html_url: z.string().url(),
  description: z.string().nullable(),
  private: z.boolean(),
  fork: z.boolean(),
  archived: z.boolean(),
  disabled: z.boolean().optional(),
  is_template: z.boolean().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  pushed_at: z.string().nullable(),
  default_branch: z.string().nullable(),
  size: z.number().int(),
  language: z.string().nullable(),
  topics: z.array(z.string()).optional(),
  stargazers_count: z.number().int(),
  forks_count: z.number().int(),
  open_issues_count: z.number().int(),
  license: z.object({ spdx_id: z.string() }).passthrough().nullable().optional(),
}).passthrough();

const searchSchema = z.object({ total_count: z.number().int(), incomplete_results: z.boolean(), items: z.array(repositorySchema) });
const readmeSchema = z.object({ sha: z.string(), content: z.string(), encoding: z.literal("base64") });
const treeSchema = z.object({
  sha: z.string(),
  truncated: z.boolean(),
  tree: z.array(z.object({ path: z.string(), type: z.string() }).passthrough()),
});

export type RepositoryDetails = {
  readmeText: string | null;
  readmeSha: string | null;
  treeSha: string | null;
  treeStatus: "complete" | "truncated";
  treeTruncated: boolean;
  signals: RepositorySignals;
  hasSetupInstructions: boolean;
};

export interface DiscoveryProvider {
  discover(query: string, start: Date, end: Date): AsyncIterable<DiscoveryResult>;
  searchTrending(query: string): AsyncIterable<DiscoveryResult>;
  getDetails(repository: GitHubRepository): Promise<RepositoryDetails>;
}

export function parseGitHubSearchResponse(payload: unknown) {
  return searchSchema.parse(payload);
}

export class GitHubDiscoveryProvider implements DiscoveryProvider {
  constructor(private readonly token = process.env.GITHUB_TOKEN, private readonly fetcher: typeof fetch = fetch) {}

  private async request(path: string): Promise<Response> {
    const headers: Record<string, string> = {
      accept: "application/vnd.github+json",
      "user-agent": "RepoRadar-Local",
      "x-github-api-version": "2022-11-28",
    };
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    let lastResponse: Response | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await this.fetcher(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(30_000) });
      if (response.ok || (response.status >= 400 && response.status < 500 && ![403, 429].includes(response.status))) return response;
      lastResponse = response;
      if (attempt < 2) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const reset = Number(response.headers.get("x-ratelimit-reset"));
        const resetDelay = reset ? reset * 1000 - Date.now() : 0;
        await new Promise((resolve) => setTimeout(resolve, Math.min(60_000, Math.max(1000 * 2 ** attempt, retryAfter * 1000 || 0, resetDelay))));
      }
    }
    const body = await lastResponse?.text();
    throw new Error(`GitHub API failed after retries: ${lastResponse?.status} ${body?.slice(0, 300) ?? ""}`);
  }

  private async searchPage(query: string, start: Date, end: Date, page: number) {
    const created = `created:${start.toISOString()}..${end.toISOString()}`;
    const q = `${query} is:public fork:false archived:false ${created}`;
    const response = await this.request(`/search/repositories?q=${encodeURIComponent(q)}&per_page=100&page=${page}&sort=created&order=desc`);
    if (!response.ok) throw new Error(`GitHub repository search failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
    return parseGitHubSearchResponse(await response.json());
  }

  async *discover(query: string, start: Date, end: Date): AsyncIterable<DiscoveryResult> {
    const first = await this.searchPage(query, start, end, 1);
    if (first.incomplete_results) throw new Error(`GitHub reported incomplete search results for ${query}`);
    if (first.total_count > 1000) {
      if (end.getTime() - start.getTime() <= 60 * 60 * 1000) throw new Error(`Search window remains above 1,000 results at one-hour resolution: ${query}`);
      const middle = new Date((start.getTime() + end.getTime()) / 2);
      yield* this.discover(query, start, middle);
      yield* this.discover(query, middle, end);
      return;
    }
    for (const repository of first.items) yield { repository, matchedQuery: query };
    const pages = Math.ceil(first.total_count / 100);
    for (let page = 2; page <= pages; page++) {
      const result = await this.searchPage(query, start, end, page);
      if (result.incomplete_results) throw new Error(`GitHub reported incomplete search results for ${query}`);
      for (const repository of result.items) yield { repository, matchedQuery: query };
    }
  }

  async *searchTrending(query: string): AsyncIterable<DiscoveryResult> {
    const q = `${query} is:public fork:false archived:false`;
    const response = await this.request(`/search/repositories?q=${encodeURIComponent(q)}&per_page=100&page=1&sort=stars&order=desc`);
    if (!response.ok) throw new Error(`GitHub trending search failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
    const result = parseGitHubSearchResponse(await response.json());
    if (result.incomplete_results) throw new Error(`GitHub reported incomplete trending results for ${query}`);
    for (const repository of result.items) yield { repository, matchedQuery: query };
  }

  async getDetails(repository: GitHubRepository): Promise<RepositoryDetails> {
    let readmeText: string | null = null;
    let readmeSha: string | null = null;
    const readmeResponse = await this.request(`/repos/${encodeURIComponent(repository.owner.login)}/${encodeURIComponent(repository.name)}/readme`);
    if (readmeResponse.ok) {
      const readme = readmeSchema.parse(await readmeResponse.json());
      readmeText = Buffer.from(readme.content, "base64").toString("utf8").slice(0, 65_536);
      readmeSha = readme.sha;
    } else if (readmeResponse.status !== 404) {
      throw new Error(`README request failed (${readmeResponse.status})`);
    }

    const treeResponse = await this.request(`/repos/${encodeURIComponent(repository.owner.login)}/${encodeURIComponent(repository.name)}/git/trees/${encodeURIComponent(repository.default_branch ?? "HEAD")}?recursive=1`);
    if (!treeResponse.ok) throw new Error(`Repository tree request failed (${treeResponse.status})`);
    const tree = treeSchema.parse(await treeResponse.json());
    const signals = deriveSignals(tree.tree.filter((entry) => entry.type === "blob").map((entry) => entry.path));
    return {
      readmeText,
      readmeSha,
      treeSha: tree.sha,
      treeStatus: tree.truncated ? "truncated" : "complete",
      treeTruncated: tree.truncated,
      signals,
      hasSetupInstructions: hasSetupInstructions(readmeText),
    };
  }
}
