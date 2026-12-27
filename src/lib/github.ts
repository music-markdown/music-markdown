import { Base64 } from "js-base64";
import { encodePath } from "./addresses.js";

const GITHUB_API_URL = "https://api.github.com";
const GITHUB_RAW_URL = "https://raw.githubusercontent.com";

export function isValidGithubToken(gitHubToken: string | null) {
  return (
    !!gitHubToken &&
    (!!gitHubToken.match(/^[0-9a-f]{40}$/) ||
      !!gitHubToken.match(/^ghp_[a-zA-Z0-9]{36}$/) ||
      !!gitHubToken.match(/^github_pat_[a-zA-Z0-9_]+$/))
  );
}

interface Options extends RequestInit {
  gitHubToken?: string;
}

/**
 * Performs a fetch to the GitHub API.
 */
export async function gitHubApiFetch(
  path: string,
  { gitHubToken, ...init }: Options,
) {
  const input = new URL(path, GITHUB_API_URL);

  if (gitHubToken) {
    init = {
      ...init,
      ...{ headers: { Authorization: `token ${gitHubToken}` } },
    };
  }

  return reach(new Request(input, init));
}

async function reach(request: Request) {
  try {
    return await fetch(request);
  } catch (error) {
    throw new Error("GitHub can't be reached. You may be offline.", {
      cause: error,
    });
  }
}

export interface SongFile {
  markdown: string;
  /** Identifies this version of the file to GitHub. */
  sha: string;
}

export async function fetchSong(
  repo: string,
  branch: string,
  path: string,
  gitHubToken: string,
): Promise<SongFile> {
  const file = await getJson<{ type: string; content: string; sha: string }>(
    contentsPath(repo, branch, path),
    { what: path, gitHubToken },
  );
  if (file.type !== "file") throw new Error(`${path} is not a file.`);
  return { markdown: Base64.decode(file.content), sha: file.sha };
}

/** The song on GitHub isn't the version being replaced. */
export class ConflictError extends Error {}

/**
 * Saves a song, replacing the version with the given sha, or creating the song
 * if there isn't one. Returns the new version's sha.
 */
export async function saveSong(
  repo: string,
  branch: string,
  path: string,
  { markdown, sha }: { markdown: string; sha?: string },
  gitHubToken: string,
): Promise<string> {
  const response = await gitHubApiFetch(
    `/repos/${repo}/contents/${encodePath(path)}`,
    {
      method: "PUT",
      body: JSON.stringify({
        message: `Music Markdown published ${path}`,
        content: Base64.encode(markdown),
        branch,
        sha,
      }),
      gitHubToken,
    },
  );
  switch (response.status) {
    case 200:
    case 201:
      return (await response.json()).content.sha;
    case 401:
      throw new Error(explain(401, path));
    case 403:
    case 404:
      throw new Error(`Your token can't save to ${repo}.`);
    case 409:
      throw new ConflictError(`${path} has changed on GitHub.`);
    case 422:
      if (!sha) throw new ConflictError(`${path} already exists.`);
  }
  throw new Error(`GitHub couldn't save ${path} (${response.status}).`);
}

/** Fetches a repository's default branch, and whether it's private. */
export async function fetchRepo(repo: string, gitHubToken: string) {
  const found = await getJson<{ default_branch: string; private: boolean }>(
    `/repos/${repo}`,
    { what: repo, gitHubToken },
  );
  return { branch: found.default_branch, isPrivate: found.private };
}

/** Fetches the sha of a branch's latest commit. */
export async function fetchCommit(
  repo: string,
  branch: string,
  gitHubToken: string,
) {
  const { commit } = await getJson<{ commit: { sha: string } }>(
    `/repos/${repo}/branches/${encodeURIComponent(branch)}`,
    { what: repo, gitHubToken },
  );
  return commit.sha;
}

export async function fetchBranches(repo: string, gitHubToken: string) {
  const branches = await getJson<{ name: string }[]>(
    `/repos/${repo}/branches?per_page=100`,
    { what: repo, gitHubToken },
  );
  return branches.map(({ name }) => name);
}

export interface FolderItem {
  name: string;
  path: string;
  type: "file" | "dir" | "symlink" | "submodule";
}

/** Fetches what's in a folder, with the folders first. */
export async function fetchFolder(
  repo: string,
  branch: string,
  path: string,
  gitHubToken: string,
): Promise<FolderItem[]> {
  const items = await getJson<FolderItem[] | FolderItem>(
    contentsPath(repo, branch, path),
    { what: path || repo, gitHubToken },
  );
  if (!Array.isArray(items)) throw new Error(`${path} is not a folder.`);
  return items.sort(inListOrder);
}

/** Sorts folders first, each in alphabetical order. */
export function inListOrder(a: FolderItem, b: FolderItem) {
  return (
    Number(b.type === "dir") - Number(a.type === "dir") ||
    a.name.localeCompare(b.name)
  );
}

export interface TreeItem {
  path: string;
  type: "blob" | "tree" | "commit";
  /** Identifies the content, so it's the same for the same text. */
  sha: string;
}

/** Fetches everything in a branch or commit, at any depth. */
export async function fetchTree(
  repo: string,
  ref: string,
  gitHubToken: string,
): Promise<TreeItem[]> {
  const { tree } = await getJson<{ tree: TreeItem[] }>(
    `/repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
    { what: repo, gitHubToken },
  );
  return tree.map(({ path, type, sha }) => ({ path, type, sha }));
}

export function isSong({ path, type }: TreeItem) {
  return type === "blob" && /\.md$/i.test(path);
}

/**
 * Downloads a song's text. Public ones come from GitHub's file server, which
 * doesn't count towards the API's hourly limit but can't be sent a token.
 */
export async function downloadSong(
  repo: string,
  source: { isPrivate: boolean; commit: string; path: string; sha: string },
  gitHubToken: string,
): Promise<string> {
  const { isPrivate, commit, path, sha } = source;
  if (isPrivate) {
    const { content } = await getJson<{ content: string }>(
      `/repos/${repo}/git/blobs/${sha}`,
      { what: path, gitHubToken },
    );
    return Base64.decode(content);
  }
  const response = await reach(
    new Request(`${GITHUB_RAW_URL}/${repo}/${commit}/${encodePath(path)}`),
  );
  if (!response.ok) throw new Error(explain(response.status, path));
  return response.text();
}

function contentsPath(repo: string, branch: string, path: string) {
  return `/repos/${repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch)}`;
}

async function getJson<T>(
  path: string,
  { what, gitHubToken }: { what: string; gitHubToken: string },
): Promise<T> {
  const response = await gitHubApiFetch(path, {
    gitHubToken,
    cache: "no-cache",
  });
  if (!response.ok) throw new Error(explain(response.status, what));
  return response.json();
}

function explain(status: number, what: string) {
  switch (status) {
    case 401:
      return "GitHub didn't accept your token. It may have expired.";
    case 403:
    case 429:
      return `GitHub refused to load ${what}. It may be private, or you may have reached GitHub's hourly limit, which is higher with a token.`;
    case 404:
      return `${what} wasn't found on GitHub. If it's private, it needs a token that can read it.`;
    default:
      return `GitHub couldn't load ${what} (${status}).`;
  }
}
