export type RepositorySignals = {
  sourceFileCount: number;
  configFileCount: number;
  docsFileCount: number;
  exampleFileCount: number;
  testFileCount: number;
  hasTests: boolean;
  hasExamples: boolean;
  hasCi: boolean;
};

const sourceExtension = /\.(py|pyi|js|jsx|ts|tsx|mjs|cjs|rs|go|java|kt|kts|rb|php|cs|cpp|cc|c|h|hpp|swift|scala|lua|r|jl|ipynb)$/i;
const configNames = /(^|\/)(package\.json|pyproject\.toml|requirements[^/]*\.txt|cargo\.toml|go\.mod|pom\.xml|build\.gradle|gemfile|composer\.json|dockerfile|makefile)$/i;

export function deriveSignals(paths: string[]): RepositorySignals {
  const blobs = paths.filter((path) => !path.endsWith("/"));
  const sourceFileCount = blobs.filter((path) => sourceExtension.test(path)).length;
  const configFileCount = blobs.filter((path) => configNames.test(path)).length;
  const docsFileCount = blobs.filter((path) => /(^|\/)(docs?|documentation)\/|\.(md|mdx|rst)$/i.test(path)).length;
  const exampleFileCount = blobs.filter((path) => /(^|\/)(examples?|samples?|demos?)\//i.test(path)).length;
  const testFileCount = blobs.filter((path) => /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[^.]+$/i.test(path)).length;
  const hasCi = blobs.some((path) => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(path) || /^\.gitlab-ci\.yml$/i.test(path));
  return {
    sourceFileCount,
    configFileCount,
    docsFileCount,
    exampleFileCount,
    testFileCount,
    hasTests: testFileCount > 0,
    hasExamples: exampleFileCount > 0,
    hasCi,
  };
}

export function hasSetupInstructions(readme: string | null): boolean {
  return Boolean(readme && /\b(installation|install|getting started|setup|quick start|usage)\b/i.test(readme));
}
