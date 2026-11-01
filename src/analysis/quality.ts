export type QualityComponent = {
  key: "documentation" | "implementation" | "examples" | "activity" | "tests" | "license" | "popularity";
  label: string;
  score: number;
  maxScore: number;
  reason: string;
};

export type QualityAssessment = {
  total: number;
  isPromising: boolean;
  components: QualityComponent[];
};

export type QualityInput = {
  name: string;
  description: string | null;
  readmeText: string | null;
  sizeKb: number;
  sourceFileCount: number;
  configFileCount: number;
  docsFileCount: number;
  exampleFileCount: number;
  testFileCount: number;
  hasSetupInstructions: boolean;
  hasCi: boolean;
  licenseSpdx: string | null;
  createdAt: string;
  pushedAt: string | null;
  stargazersCount: number;
  now?: Date;
};

function component(key: QualityComponent["key"], label: string, score: number, maxScore: number, reason: string): QualityComponent {
  return { key, label, score: Math.max(0, Math.min(maxScore, score)), maxScore, reason };
}

export function assessQuality(input: QualityInput): QualityAssessment {
  const readme = input.readmeText ?? "";
  const boilerplate = /(\b(tutorial|course|walkthrough|boilerplate|starter template|hello world)\b)/i.test(
    `${input.name} ${input.description ?? ""} ${readme.slice(0, 1500)}`,
  );
  const readmePoints = readme.length >= 800 ? 10 : readme.length >= 250 ? 6 : readme.length >= 80 ? 3 : 0;
  const purposePoints = input.description || readme.length >= 80 ? 5 : 0;
  const structurePoints = /^#{1,3}\s/m.test(readme) || /```/.test(readme) ? 5 : 0;
  const docsPoints = input.docsFileCount > 0 ? 5 : 0;
  const documentation = component(
    "documentation",
    "Documentation",
    readmePoints + purposePoints + structurePoints + docsPoints,
    25,
    readmePoints ? `${readme.length.toLocaleString()} README characters, ${input.docsFileCount} documentation files` : "Little or no substantive README content",
  );

  const sourcePoints = input.sourceFileCount >= 20 ? 12 : input.sourceFileCount >= 5 ? 9 : input.sourceFileCount >= 1 ? 4 : 0;
  const sizePoints = input.sizeKb >= 1000 ? 8 : input.sizeKb >= 100 ? 5 : input.sizeKb >= 10 ? 2 : 0;
  const configPoints = Math.min(4, input.configFileCount + (input.hasCi ? 1 : 0));
  const substancePoints = boilerplate || input.sourceFileCount === 0 ? 0 : 6;
  const implementation = component(
    "implementation",
    "Implementation",
    sourcePoints + sizePoints + configPoints + substancePoints,
    30,
    `${input.sourceFileCount} source files, ${input.sizeKb} KB${boilerplate ? "; tutorial/boilerplate penalty applied" : ""}`,
  );

  const setupPoints = input.hasSetupInstructions || /\b(installation|install|getting started|setup|quick start)\b/i.test(readme) ? 6 : 0;
  const usagePoints = /```/.test(readme) || /\b(usage|example|quick start)\b/i.test(readme) ? 5 : 0;
  const examplePoints = Math.min(4, input.exampleFileCount);
  const examples = component(
    "examples",
    "Examples & setup",
    setupPoints + usagePoints + examplePoints,
    15,
    `${setupPoints ? "Setup instructions" : "No clear setup instructions"}; ${input.exampleFileCount} example files`,
  );

  const now = input.now ?? new Date();
  const created = new Date(input.createdAt).getTime();
  const pushed = input.pushedAt ? new Date(input.pushedAt).getTime() : 0;
  const developmentPoints = pushed > created + 60 * 60 * 1000 ? 6 : pushed ? 2 : 0;
  const recentPoints = pushed && now.getTime() - pushed <= 30 * 24 * 60 * 60 * 1000 ? 4 : 0;
  const activity = component(
    "activity",
    "Active development",
    developmentPoints + recentPoints,
    10,
    pushed ? `Last pushed ${new Date(pushed).toISOString().slice(0, 10)}` : "No push activity reported",
  );

  const tests = component(
    "tests",
    "Tests",
    input.testFileCount > 0 ? 10 : 0,
    10,
    input.testFileCount > 0 ? `${input.testFileCount} test files detected` : "No test files detected",
  );
  const licensed = Boolean(input.licenseSpdx && input.licenseSpdx !== "NOASSERTION");
  const license = component("license", "License", licensed ? 5 : 0, 5, licensed ? `${input.licenseSpdx} license` : "No recognized license");
  const popularityScore = Math.min(5, Math.floor(Math.log10(input.stargazersCount + 1) * 2.5));
  const popularity = component("popularity", "Popularity", popularityScore, 5, `${input.stargazersCount} stars (secondary signal)`);
  const components = [documentation, implementation, examples, activity, tests, license, popularity];
  const total = components.reduce((sum, item) => sum + item.score, 0);
  return {
    total,
    isPromising: total >= 65 && documentation.score >= 12 && implementation.score >= 15,
    components,
  };
}
