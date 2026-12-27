import { SvelteMap } from "svelte/reactivity";
import { parentOf } from "./addresses.js";
import {
  downloadSong,
  fetchCommit,
  fetchRepo,
  fetchSong,
  fetchTree,
  inListOrder,
  isSong,
  saveSong,
  type FolderItem,
  type SongFile,
  type TreeItem,
} from "./github.js";
import { repos } from "./repos.svelte.js";
import {
  canSaveSongs,
  deleteSong,
  deleteSongs,
  readSong,
  reposWithSongs,
  savedShas,
  writeSong,
} from "./saved-songs.js";
import { gitHubToken } from "./settings.svelte.js";
import { Stored } from "./stored.svelte.js";

/** The default branch of an added repository, whose songs are on this device. */
export interface SavedRepo {
  branch: string;
  commit: string;
  isPrivate: boolean;
  items: TreeItem[];
}

const DOWNLOADS_AT_ONCE = 8;

const library = new Stored<Record<string, SavedRepo>>("library", {});
const syncing = new SvelteMap<string, Promise<void>>();

export function savedRepo(repo: string): SavedRepo | undefined {
  return library.value[repo];
}

/** The saved repository, if the branch is the one that's saved. */
export function savedBranch(repo: string, branch: string) {
  const saved = savedRepo(repo);
  return saved?.branch === branch ? saved : undefined;
}

/** The version of a song on this device, if there is one. */
export function savedSha(repo: string, branch: string, path: string) {
  return savedBranch(repo, branch)?.items.find((item) => item.path === path)
    ?.sha;
}

export function isSyncing(repo: string) {
  return syncing.has(repo);
}

export function folderItems({ items }: SavedRepo, folder: string) {
  return items
    .filter(({ path }) => parentOf(path) === folder)
    .map<FolderItem>(({ path, type }) => ({
      name: path.split("/").at(-1)!,
      path,
      type: type === "tree" ? "dir" : "file",
    }))
    .sort(inListOrder);
}

/** Opens a song from this device if it's there, and otherwise from GitHub. */
export async function openSong(
  repo: string,
  branch: string,
  path: string,
): Promise<SongFile> {
  const sha = savedSha(repo, branch, path);
  const markdown = sha && (await readSong(repo, sha));
  return sha && markdown !== undefined
    ? { markdown, sha }
    : fetchSong(repo, branch, path, gitHubToken.value);
}

/** Saves a song to GitHub, and on this device if its repository is. */
export async function publishSong(
  repo: string,
  branch: string,
  path: string,
  song: { markdown: string; sha?: string },
): Promise<SongFile> {
  const { markdown } = song;
  const sha = await saveSong(repo, branch, path, song, gitHubToken.value);
  if (savedBranch(repo, branch)) {
    await writeSong(repo, sha, markdown);
    const saved = savedRepo(repo);
    if (saved) {
      const others = saved.items.filter((item) => item.path !== path);
      // The commit stays as it was, so the next sync looks for changes that
      // other people made before this one.
      setSaved(repo, {
        ...saved,
        items: [...others, { path, type: "blob", sha }],
      });
    }
  }
  return { markdown, sha };
}

/**
 * Brings every added repository up to date, and deletes the songs of those that
 * were removed or need a token that's gone. Rejects with the first problem,
 * once the others are done.
 */
export async function syncLibrary() {
  if (!canSaveSongs()) return;
  for (const repo of await reposWithSongs()) {
    // A sync that's running checks this itself when it's done.
    if (!syncing.has(repo) && !mayKeep(repo, savedRepo(repo)?.isPrivate)) {
      await forget(repo);
    }
  }
  const results = await Promise.allSettled(repos.value.map(syncRepo));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}

export function syncRepo(repo: string): Promise<void> {
  if (!canSaveSongs()) return Promise.resolve();
  const running = syncing.get(repo);
  if (running) return running;
  const sync = download(repo).finally(() => syncing.delete(repo));
  syncing.set(repo, sync);
  return sync;
}

async function download(repo: string): Promise<void> {
  const token = gitHubToken.value;
  const before = savedRepo(repo);
  const { branch, isPrivate } = await fetchRepo(repo, token);
  const commit = await fetchCommit(repo, branch, token);
  const items =
    before?.commit === commit
      ? before.items
      : await fetchTree(repo, commit, token);

  const songs = items.filter(isSong);
  const held = await savedShas(repo);
  const missing = songs.filter(({ sha }) => !held.has(sha));
  const downloadMissing = async () => {
    for (let song; (song = missing.shift());) {
      const source = { isPrivate, commit, ...song };
      const markdown = await downloadSong(repo, source, token);
      await writeSong(repo, song.sha, markdown);
    }
  };
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, downloadMissing));

  if (!mayKeep(repo, isPrivate)) return forget(repo);
  // A song was saved in the meantime, so this may be from before it.
  if (savedRepo(repo) !== before) return download(repo);

  setSaved(repo, { branch, commit, isPrivate, items });
  const wanted = new Set(songs.map(({ sha }) => sha));
  for (const sha of held) if (!wanted.has(sha)) await deleteSong(repo, sha);
}

function mayKeep(repo: string, isPrivate = false) {
  return repos.value.includes(repo) && (!isPrivate || !!gitHubToken.value);
}

async function forget(repo: string) {
  const { [repo]: _, ...others } = library.value;
  library.value = others;
  await deleteSongs(repo);
}

function setSaved(repo: string, saved: SavedRepo) {
  library.value = { ...library.value, [repo]: saved };
}
