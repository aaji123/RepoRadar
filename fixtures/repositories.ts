import type { DiscoveryProvider, RepositoryDetails } from "../src/discovery/github";
import { deriveSignals, hasSetupInstructions } from "../src/discovery/signals";
import type { DiscoveryResult, GitHubRepository } from "../src/discovery/types";
import { createTrendingFixtureRepositories } from "./trending";

function daysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

export function createFixtureRepositories(now = new Date()): GitHubRepository[] {
  const definitions = [
    [1001, "agent-foundry", "A production-ready toolkit for observable AI agents and MCP workflows.", "TypeScript", ["ai-agents", "mcp", "llm"], 42],
    [1002, "llm-eval-kit", "Reproducible evaluations and dataset comparisons for large language models.", "Python", ["llm", "evaluation"], 18],
    [1003, "vision-stream", "Multimodal inference experiments for real-time image understanding.", "Python", ["multimodal", "computer-vision"], 9],
    [1004, "llm-starter-tutorial", "A hello world starter template following an LLM tutorial.", "Jupyter Notebook", ["llm", "tutorial"], 250],
    [1005, "reasoning-notes", "Notes and small experiments from recent AI research papers.", "Python", ["ai-research"], 2],
    [1006, "dataset-forge", "Tools for validating and versioning machine learning datasets.", "Rust", ["machine-learning", "dataset"], 14],
  ] as const;
  const repositories = definitions.map(([id, name, description, language, topics, stars], index) => ({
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
    created_at: daysAgo(now, index + 0.2),
    updated_at: daysAgo(now, 0.1),
    pushed_at: daysAgo(now, 0.1),
    default_branch: "main",
    size: id === 1004 ? 40 : id === 1005 ? 90 : 1400 + index * 250,
    language,
    topics: [...topics],
    stargazers_count: stars,
    forks_count: Math.floor(stars / 4),
    open_issues_count: index,
    license: id === 1005 ? null : { spdx_id: "MIT" },
  }));
  const excluded = [
    { ...repositories[0], id: 9001, node_id: "R_9001", name: "forked-agent", full_name: "reporadar-fixtures/forked-agent", fork: true },
    { ...repositories[1], id: 9002, node_id: "R_9002", name: "archived-eval", full_name: "reporadar-fixtures/archived-eval", archived: true },
    { ...repositories[2], id: 9003, node_id: "R_9003", name: "empty-vision", full_name: "reporadar-fixtures/empty-vision", size: 0, default_branch: null },
    { ...repositories[3], id: 9004, node_id: "R_9004", name: "casino-crypto-giveaway", full_name: "reporadar-fixtures/casino-crypto-giveaway", description: "SEO backlinks and free followers" },
  ];
  return [...repositories, ...excluded];
}

export function fixtureDetails(repository: GitHubRepository): RepositoryDetails {
  const isBoilerplate = repository.id === 1004;
  const isSmall = repository.id === 1005;
  const sourceCount = isBoilerplate ? 1 : isSmall ? 3 : 26;
  const testCount = isBoilerplate || isSmall ? 0 : 7;
  const exampleCount = isSmall || isBoilerplate ? 0 : 4;
  const paths = [
    "README.md",
    ...(repository.language === "Rust" ? ["Cargo.toml"] : repository.language === "TypeScript" ? ["package.json"] : ["pyproject.toml"]),
    ...Array.from({ length: sourceCount }, (_, i) => `src/module-${i}.${repository.language === "Rust" ? "rs" : repository.language === "TypeScript" ? "ts" : "py"}`),
    ...Array.from({ length: testCount }, (_, i) => `tests/test-${i}.py`),
    ...Array.from({ length: exampleCount }, (_, i) => `examples/example-${i}.py`),
    ...Array.from({ length: isSmall || isBoilerplate ? 0 : 5 }, (_, i) => `docs/guide-${i}.md`),
    ...(isSmall || isBoilerplate ? [] : [".github/workflows/test.yml"]),
  ];
  const readme = isSmall
    ? "# Reasoning notes\n\nShort notes on reasoning papers and a few preliminary experiments."
    : `# ${repository.name}\n\n${repository.description}\n\n${isBoilerplate ? "This tutorial boilerplate prints a response." : "This project provides a substantive implementation with modular components and reproducible behavior."}\n\n## Installation\n\nInstall the package with your standard package manager.\n\n## Usage\n\n\`\`\`sh\nreporadar-example --help\n\`\`\`\n\nSee the examples and documentation for configuration details.\n`;
  const signals = deriveSignals(paths);
  return {
    readmeText: readme,
    readmeSha: `sha-${repository.id}-${repository.updated_at}`,
    treeSha: `tree-${repository.id}-${repository.updated_at}`,
    treeStatus: "complete",
    treeTruncated: false,
    signals,
    hasSetupInstructions: hasSetupInstructions(readme),
  };
}

export class FixtureDiscoveryProvider implements DiscoveryProvider {
  constructor(
    private readonly repositories = createFixtureRepositories(),
    private readonly trendingRepositories = createTrendingFixtureRepositories(),
  ) {}

  async *discover(query: string, start: Date, end: Date): AsyncIterable<DiscoveryResult> {
    for (const repository of this.repositories) {
      const created = new Date(repository.created_at).getTime();
      if (created >= start.getTime() && created <= end.getTime()) yield { repository, matchedQuery: query };
    }
  }

  async *searchTrending(query: string): AsyncIterable<DiscoveryResult> {
    for (const repository of this.trendingRepositories) yield { repository, matchedQuery: query };
  }

  async getDetails(repository: GitHubRepository): Promise<RepositoryDetails> {
    return fixtureDetails(repository);
  }
}
