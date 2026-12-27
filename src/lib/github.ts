import { Base64 } from "js-base64";
import { accessToken, currentAccount } from "./account.svelte.js";
import { encodePath, isWithin } from "./addresses.js";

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

/**
 * Performs a fetch to the GitHub API, as whoever is logged in.
 */
export async function gitHubApiFetch(path: string, init: RequestInit) {
  const token = await accessToken();
  return reach(
    new Request(new URL(path, GITHUB_API_URL), {
      ...init,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
  );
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
): Promise<SongFile> {
  const file = await getJson<{ type: string; content: string; sha: string }>(
    contentsPath(repo, branch, path),
    path,
  );
  if (file.type !== "file") throw new Error(`${path} is not a file.`);
  return { markdown: Base64.decode(file.content), sha: file.sha };
}

/** Whoever is logged in can't save to the repository. */
export class AccessError extends Error {}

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
      throw new AccessError(`You can't save to ${repo}.`);
    case 409:
      throw new ConflictError(`${path} has changed on GitHub.`);
    case 422:
      if (!sha) throw new ConflictError(`${path} already exists.`);
  }
  throw new Error(`GitHub couldn't save ${path} (${response.status}).`);
}

interface Change {
  repo: string;
  branch: string;
  /** The song or folder to change. */
  from: string;
  /** Its new path, or undefined to delete it. */
  to?: string;
}

/**
 * Moves, renames or deletes a song, or everything in a folder, in one commit. Returns
 * the paths of the files there are afterwards.
 */
export async function changeFiles({
  repo,
  branch,
  from,
  to,
}: Change): Promise<string[]> {
  const git = `/repos/${repo}/git`;
  const { commit } = await getJson<{
    commit: { sha: string; commit: { tree: { sha: string } } };
  }>(`/repos/${repo}/branches/${encodeURIComponent(branch)}`, repo);
  const base = commit.commit.tree.sha;
  const { tree } = await getJson<{ tree: GitHubTreeItem[] }>(
    `${git}/trees/${base}?recursive=1`,
    repo,
  );

  const files = tree.filter(({ type }) => type !== "tree");
  const changed = files.filter(({ path }) => isWithin(path, from));
  if (!changed.length) throw new Error(`${from} is no longer on GitHub.`);
  const kept = files.filter((file) => !changed.includes(file));
  if (to !== undefined && kept.some(({ path }) => isWithin(path, to))) {
    throw new ConflictError(`${to} already exists.`);
  }
  const removed = changed.map((file) => ({ ...file, sha: null }));
  const added =
    to === undefined
      ? []
      : changed.map((file) => ({
          ...file,
          path: to + file.path.slice(from.length),
        }));

  const newTree = await send<{ sha: string }>(repo, "POST", `${git}/trees`, {
    base_tree: base,
    tree: [...removed, ...added].map(({ path, mode, type, sha }) => ({
      path,
      mode,
      type,
      sha,
    })),
  });
  const newCommit = await send<{ sha: string }>(
    repo,
    "POST",
    `${git}/commits`,
    {
      message:
        to === undefined
          ? `Music Markdown deleted ${from}`
          : `Music Markdown moved ${from} to ${to}`,
      tree: newTree.sha,
      parents: [commit.sha],
    },
  );
  await send(repo, "PATCH", `${git}/refs/heads/${encodePath(branch)}`, {
    sha: newCommit.sha,
  });
  return [...kept, ...added].map(({ path }) => path);
}

async function send<T>(
  repo: string,
  method: string,
  path: string,
  body: object,
): Promise<T> {
  const response = await gitHubApiFetch(path, {
    method,
    body: JSON.stringify(body),
  });
  if (response.ok) return response.json();
  switch (response.status) {
    case 401:
      throw new Error(explain(401, repo));
    case 403:
    case 404:
      throw new AccessError(`You can't save to ${repo}.`);
    default:
      throw new Error(
        `GitHub couldn't make the change (${response.status}). If someone else has just changed ${repo}, try again.`,
      );
  }
}

/** Fetches a repository's default branch, and whether it's private. */
export async function fetchRepo(repo: string) {
  const found = await getJson<{ default_branch: string; private: boolean }>(
    `/repos/${repo}`,
    repo,
  );
  return { branch: found.default_branch, isPrivate: found.private };
}

/**
 * Fetches the repositories that whoever is logged in has shared with the app,
 * with the most recently changed first.
 */
export async function fetchSharedRepos(): Promise<string[]> {
  const what = "your repositories";
  const installations = await getPages<{ id: number }>(
    "/user/installations",
    "installations",
    what,
  );
  const shared = await Promise.all(
    installations.map(({ id }) =>
      getPages<{ full_name: string; pushed_at: string | null }>(
        `/user/installations/${id}/repositories`,
        "repositories",
        what,
      ),
    ),
  );
  return shared
    .flat()
    .sort((a, b) => (b.pushed_at ?? "").localeCompare(a.pushed_at ?? ""))
    .map((repo) => repo.full_name);
}

/** Fetches the sha of a branch's latest commit. */
export async function fetchCommit(repo: string, branch: string) {
  const { commit } = await getJson<{ commit: { sha: string } }>(
    `/repos/${repo}/branches/${encodeURIComponent(branch)}`,
    repo,
  );
  return commit.sha;
}

export async function fetchBranches(repo: string) {
  const branches = await getJson<{ name: string }[]>(
    `/repos/${repo}/branches?per_page=100`,
    repo,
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
): Promise<FolderItem[]> {
  const items = await getJson<FolderItem[] | FolderItem>(
    contentsPath(repo, branch, path),
    path || repo,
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
  /**
   * Set on a symbolic link. Its text is the path it points to, which `target`
   * holds once that's been downloaded.
   */
  link?: { sha: string; target?: string };
}

type GitHubTreeItem = {
  path: string;
  mode: string;
  type: TreeItem["type"];
  sha: string;
};

/** Fetches everything in a branch or commit, at any depth. */
export async function fetchTree(
  repo: string,
  ref: string,
): Promise<TreeItem[]> {
  const { tree } = await getJson<{ tree: GitHubTreeItem[] }>(
    `/repos/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
    repo,
  );
  return tree.map(({ path, mode, type, sha }) =>
    mode === SYMBOLIC_LINK
      ? { path, type, sha, link: { sha } }
      : { path, type, sha },
  );
}

const SYMBOLIC_LINK = "120000";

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
): Promise<string> {
  const { isPrivate, commit, path, sha } = source;
  if (isPrivate) {
    const { content } = await getJson<{ content: string }>(
      `/repos/${repo}/git/blobs/${sha}`,
      path,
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

/** Fetches every item of a list that GitHub sends a page at a time. */
async function getPages<T>(
  path: string,
  key: string,
  what: string,
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const address = `${path}?per_page=100&page=${page}`;
    const found = await getJson<Record<string, T[]>>(address, what);
    items.push(...found[key]);
    if (found[key].length < 100) return items;
  }
}

async function getJson<T>(path: string, what: string): Promise<T> {
  const response = await gitHubApiFetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(explain(response.status, what));
  return response.json();
}

function explain(status: number, what: string) {
  switch (status) {
    case 401:
      return "GitHub no longer accepts your login or token. Log in again.";
    case 403:
    case 429:
      return `GitHub refused to load ${what}. You may have reached its hourly limit, which is higher when you're logged in.`;
    case 404:
      return `${what} wasn't found on GitHub. ${ifPrivate()}`;
    default:
      return `GitHub couldn't load ${what} (${status}).`;
  }
}

function ifPrivate() {
  switch (currentAccount()) {
    case "":
      return "If it's private, log in first.";
    case "login":
      return "If it's private, use Choose repositories in the menu to share it with this app.";
    default:
      return "If it's private, it needs a token that can read it.";
  }
}
