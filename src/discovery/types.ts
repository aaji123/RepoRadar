export type GitHubRepository = {
  id: number;
  node_id: string;
  name: string;
  full_name: string;
  owner: { login: string };
  html_url: string;
  description: string | null;
  private: boolean;
  fork: boolean;
  archived: boolean;
  disabled?: boolean;
  is_template?: boolean;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
  default_branch: string | null;
  size: number;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  license?: { spdx_id: string } | null;
};

export type SearchWindow = { start: Date; end: Date; query: string };
export type DiscoveryResult = { repository: GitHubRepository; matchedQuery: string };

export type IngestionStats = {
  discovered: number;
  eligible: number;
  inserted: number;
  updated: number;
  filtered: number;
  analyzed: number;
  cached: number;
  failed: number;
  trendingDiscovered: number;
  trendingSnapshots: number;
  rejectionReasons: Record<string, number>;
};

export const emptyIngestionStats = (): IngestionStats => ({
  discovered: 0,
  eligible: 0,
  inserted: 0,
  updated: 0,
  filtered: 0,
  analyzed: 0,
  cached: 0,
  failed: 0,
  trendingDiscovered: 0,
  trendingSnapshots: 0,
  rejectionReasons: {},
});
