import { Base64 } from "js-base64";
import { encodePath } from "./addresses.js";

const GITHUB_API_URL = "https://api.github.com";

interface GitHubFile {
  message: string;
  content: string;
  branch: string;
  sha?: string;
}

export async function putContents(
  repo: string,
  path: string,
  content: string,
  sha: string | null,
  branch: string,
  gitHubToken: string,
) {
  const body: GitHubFile = {
    message: `Music Markdown published ${path}`,
    content: Base64.encode(content),
    branch,
  };

  if (sha) {
    body.sha = sha;
  }

  return gitHubApiFetch(`/repos/${repo}/contents/${encodePath(path)}`, {
    method: "PUT",
    mode: "cors",
    body: JSON.stringify(body),
    gitHubToken,
  });
}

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

  return fetch(new Request(input, init));
}

/** Fetches a song's Markdown. */
export async function fetchSong(
  repo: string,
  branch: string,
  path: string,
  gitHubToken: string,
): Promise<string> {
  const file = await getJson<{ type: string; content: string }>(
    contentsPath(repo, branch, path),
    { what: path, gitHubToken },
  );
  if (file.type !== "file") throw new Error(`${path} is not a file.`);
  return Base64.decode(file.content);
}

export async function fetchDefaultBranch(repo: string, gitHubToken: string) {
  const { default_branch } = await getJson<{ default_branch: string }>(
    `/repos/${repo}`,
    { what: repo, gitHubToken },
  );
  return default_branch;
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
  return items.sort(
    (a, b) =>
      Number(b.type === "dir") - Number(a.type === "dir") ||
      a.name.localeCompare(b.name),
  );
}

/** Fetches the paths of every song on a branch. */
export async function fetchSongPaths(
  repo: string,
  branch: string,
  gitHubToken: string,
): Promise<string[]> {
  const { tree } = await getJson<{ tree: { path: string; type: string }[] }>(
    `/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { what: repo, gitHubToken },
  );
  return tree
    .filter(({ path, type }) => type === "blob" && /\.md$/i.test(path))
    .map(({ path }) => path);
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
