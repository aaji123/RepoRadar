import type { GitHubRepository } from "./types";

export type FilterResult = { eligible: true } | { eligible: false; reason: string };

const obviousSpam = /(\b(casino|betting|forex signals?|crypto giveaway|free robux|onlyfans|seo backlinks?|cheap followers|porn|xxx)\b)/i;

export function filterRepository(repo: GitHubRepository): FilterResult {
  if (repo.private) return { eligible: false, reason: "not-public" };
  if (repo.fork) return { eligible: false, reason: "fork" };
  if (repo.archived) return { eligible: false, reason: "archived" };
  if (repo.disabled) return { eligible: false, reason: "disabled" };
  if (repo.size <= 0 || !repo.default_branch) return { eligible: false, reason: "empty" };
  const identity = `${repo.full_name} ${repo.description ?? ""}`;
  if (obviousSpam.test(identity)) return { eligible: false, reason: "obvious-spam" };
  const compact = identity.replace(/\s+/g, "");
  if (compact.length > 80 && /(.)\1{15,}/.test(compact)) return { eligible: false, reason: "repetitive-spam" };
  return { eligible: true };
}
