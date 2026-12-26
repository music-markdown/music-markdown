import { Base64 } from "js-base64";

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

  return gitHubApiFetch(`/repos/${repo}/contents/${path}`, {
    method: "PUT",
    mode: "cors",
    body: JSON.stringify(body),
    gitHubToken,
  });
}

export interface RepoMetadata {
  full_name: string;
  default_branch: string;
}

/**
 * Returns the list of repo names and corresponding GitHub metadata.
 */
export async function getRepoMetadata(
  repos: string[],
  { gitHubToken }: Options,
): Promise<RepoMetadata[]> {
  return Promise.all(
    repos.map(async (repo) =>
      (await gitHubApiFetch(`/repos/${repo}`, { gitHubToken })).json(),
    ),
  );
}

export async function verifyRepoExists(repo: string, { gitHubToken }: Options) {
  const response = await gitHubApiFetch(`/repos/${repo}`, { gitHubToken });
  if (response.status === 404) {
    throw new Error(`"${repo}" not found on GitHub.`);
  }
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
  const response = await gitHubApiFetch(
    `/repos/${repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch)}`,
    { gitHubToken, cache: "no-cache" },
  );
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? `${path} wasn't found in ${repo}. If the repository is private, set a GitHub token that can read it.`
        : `GitHub couldn't load ${path} (${response.status}).`,
    );
  }
  const file = await response.json();
  if (file.type !== "file") throw new Error(`${path} is not a file.`);
  return Base64.decode(file.content);
}

function encodePath(path: string) {
  return path.split("/").map(encodeURIComponent).join("/");
}
