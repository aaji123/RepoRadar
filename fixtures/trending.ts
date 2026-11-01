import type { GitHubRepository } from "../src/discovery/types";

function daysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

export function createTrendingFixtureRepositories(now = new Date()): GitHubRepository[] {
  const definitions = [
    [2001, "open-agent-runtime", "A widely used runtime for production AI agents and tool orchestration.", "TypeScript", ["ai-agents", "llm"], 12_500, 420, "established"],
    [2002, "tensor-forge", "A popular machine learning training and inference toolkit.", "Python", ["machine-learning", "inference"], 8_200, 500, "established"],
    [2003, "multimodal-studio", "An established workspace for multimodal generative AI pipelines.", "Python", ["multimodal", "generative-ai"], 4_300, 380, "established"],
    [2004, "llm-observatory", "Open observability and evaluation for large language model systems.", "TypeScript", ["llm", "evaluation"], 1_800, 390, "established"],
    [2101, "rag-rocket", "A new retrieval-augmented generation framework gaining rapid adoption.", "Rust", ["llm", "rag"], 640, 12, "breakout"],
    [2102, "vision-agents-lite", "A lightweight vision agent library with practical examples.", "Python", ["ai-agents", "computer-vision"], 220, 20, "breakout"],
  ] as const;
  return definitions.map(([id, name, description, language, topics, stars, age, section], index) => ({
    id,
    node_id: `R_${id}`,
    name,
    full_name: `reporadar-fixtures/${name}`,
    owner: { login: "reporadar-fixtures" },
    html_url: `https://github.com/reporadar-fixtures/${name}`,
    description,
    private: false,
    fork: false,
    archived: false,
    created_at: daysAgo(now, age),
    updated_at: daysAgo(now, 0.2),
    pushed_at: daysAgo(now, index + 1),
    default_branch: "main",
    size: 2400 + index * 300,
    language,
    topics: [...topics],
    stargazers_count: stars,
    forks_count: Math.floor(stars / 5),
    open_issues_count: index * 3,
    license: { spdx_id: section === "established" ? "Apache-2.0" : "MIT" },
  }));
}
