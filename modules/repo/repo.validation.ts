/**
 * Pure and framework-free on purpose: the same rules run in the browser form and in
 * the server action. This is FORMAT validation only. Whether the repository exists
 * is decided by the Databricks pipeline and reported through the run status.
 */

export type RepoRef = {
  /** Lowercase GitHub owner (user or organisation). */
  owner: string;
  /** Lowercase repository name, without a trailing ".git". */
  name: string;
  /** Canonical lowercase "owner/name". The identity used for job parameters and Gold tables. */
  key: string;
};

export type RepoParseFailure =
  | "empty"
  | "too_long"
  | "invalid_characters"
  | "invalid_url"
  | "not_github"
  | "missing_repo"
  | "invalid_owner"
  | "invalid_name";

export type ParseRepoResult =
  | { ok: true; repo: RepoRef }
  | { ok: false; reason: RepoParseFailure; message: string };

export const MAX_REPO_INPUT_LENGTH = 200;

// Owner: 1-39 chars, letters/digits/hyphens, no leading or trailing hyphen. Consecutive
// hyphens are tolerated so legacy accounts are not rejected.
const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
// Name: 1-100 chars of letters, digits, ".", "-", "_". "." and ".." are rejected separately.
const NAME_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const BARE_GITHUB_URL = /^(?:www\.)?github\.com\//i;
const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);
const WHITESPACE_OR_CONTROL = /[\s\u0000-\u001f\u007f]/;

const MESSAGES: Record<RepoParseFailure, string> = {
  empty: "Enter a GitHub repository URL or owner/name.",
  too_long: "That input is too long.",
  invalid_characters: "Remove spaces and special characters.",
  invalid_url: "That doesn't look like a valid GitHub URL.",
  not_github: "Only github.com repositories are supported.",
  missing_repo: "Enter the repository as owner/name, for example vercel/next.js.",
  invalid_owner: "The owner name isn't valid. Use letters, numbers and hyphens.",
  invalid_name: "The repository name isn't valid. Use letters, numbers, '.', '-' and '_'.",
};

function failure(reason: RepoParseFailure): ParseRepoResult {
  return { ok: false, reason, message: MESSAGES[reason] };
}

function buildRef(owner: string, rawName: string): ParseRepoResult {
  if (!OWNER_PATTERN.test(owner)) return failure("invalid_owner");

  const name = rawName.replace(/\.git$/i, "");
  if (name === "." || name === ".." || !NAME_PATTERN.test(name)) return failure("invalid_name");

  const o = owner.toLowerCase();
  const n = name.toLowerCase();
  return { ok: true, repo: { owner: o, name: n, key: `${o}/${n}` } };
}

function parseGithubUrl(input: string): ParseRepoResult {
  let url: URL;
  try {
    url = new URL(HAS_SCHEME.test(input) ? input : `https://${input}`);
  } catch {
    return failure("invalid_url");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return failure("not_github");
  // exact host match: "github.com.evil.com" and "evil.com/github.com" both fail here
  if (!GITHUB_HOSTS.has(url.hostname)) return failure("not_github");
  if (url.username || url.password || url.port) return failure("invalid_url");

  // extra path (/tree/main, /issues, ...), query and hash are ignored
  const [owner, name] = url.pathname.split("/").filter(Boolean);
  if (!owner || !name) return failure("missing_repo");
  return buildRef(owner, name);
}

/** Accepts "owner/name" or a github.com URL; returns the canonical, validated reference. */
export function parseRepoInput(raw: string): ParseRepoResult {
  const input = raw.trim();
  if (input.length === 0) return failure("empty");
  if (input.length > MAX_REPO_INPUT_LENGTH) return failure("too_long");
  if (WHITESPACE_OR_CONTROL.test(input)) return failure("invalid_characters");

  if (HAS_SCHEME.test(input) || BARE_GITHUB_URL.test(input)) return parseGithubUrl(input);

  const segments = input.replace(/\/$/, "").split("/");
  if (segments.length !== 2) return failure("missing_repo");
  return buildRef(segments[0], segments[1]);
}

/** For dynamic route segments (/repos/[owner]/[repo]). Never trust params. */
export function parseRepoParams(owner: string, name: string): ParseRepoResult {
  return buildRef(owner, name);
}

/**
 * For server code that receives an already-canonical key ("owner/name", lowercase).
 * Throws on anything else, so a bad key can never reach SQL, a cache tag or a job parameter.
 */
export function assertRepoKey(raw: string): string {
  const parsed = parseRepoInput(raw);
  if (!parsed.ok || parsed.repo.key !== raw) {
    throw new Error("Invalid repository key");
  }
  return parsed.repo.key;
}