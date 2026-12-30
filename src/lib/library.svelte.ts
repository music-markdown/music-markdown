import { SvelteMap } from "svelte/reactivity";
import { mayKeepPrivateSongs } from "./account.svelte.js";
import { isWithin, parentOf } from "./addresses.js";
import {
  changeFiles,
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
import { moveDrafts } from "./song-draft.svelte.js";
import { moveSongPrefs } from "./song-prefs.svelte.js";
import { Stored } from "./stored.svelte.js";

/** The default branch of an added repository, whose songs are on this device. */
export interface SavedRepo {
  branch: string;
  commit: string;
  isPrivate: boolean;
  items: TreeItem[];
}

type Latest = Omit<SavedRepo, "items">;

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
    : fetchSong(repo, branch, path);
}

/** Saves a song to GitHub, and on this device if its repository is. */
export async function publishSong(
  repo: string,
  branch: string,
  path: string,
  song: { markdown: string; sha?: string },
): Promise<SongFile> {
  const { markdown } = song;
  const sha = await saveSong(repo, branch, path, song);
  if (savedBranch(repo, branch)) {
    await writeSong(repo, sha, markdown);
    const saved = savedRepo(repo);
    if (saved) {
      const others = saved.items.filter((item) => item.path !== path);
      // The commit stays as it was, so the next sync looks for changes that
      // other people made before this one.
      setSaved(repo, {
        ...saved,
        items: withFolders([...others, { path, type: "blob", sha }]),
      });
    }
  }
  return { markdown, sha };
}

/**
 * Moves or renames a song or folder, on GitHub and on this device if it's there.
 * Returns the closest folder left to the one it was in.
 */
export async function moveFiles(
  repo: string,
  branch: string,
  from: string,
  to: string,
): Promise<string> {
  const paths = await changeFiles({ repo, branch, from, to });
  updateSaved(repo, branch, (item) =>
    isWithin(item.path, from)
      ? { ...item, path: to + item.path.slice(from.length) }
      : item,
  );
  const branchPath = `${repo}/${branch}`;
  moveSongPrefs(`${branchPath}/${from}`, `${branchPath}/${to}`);
  moveDrafts(`${branchPath}/${from}`, `${branchPath}/${to}`);
  return closestFolder(paths, parentOf(from));
}

/**
 * Deletes a song or folder, on GitHub and on this device if it's there. Returns
 * the closest folder left to the one it was in.
 */
export async function deleteFiles(
  repo: string,
  branch: string,
  path: string,
): Promise<string> {
  const paths = await changeFiles({ repo, branch, from: path });
  updateSaved(repo, branch, (item) =>
    isWithin(item.path, path) ? undefined : item,
  );
  return closestFolder(paths, parentOf(path));
}

/** Finds the folder, or the closest one around it, as GitHub has no empty ones. */
function closestFolder(paths: string[], folder: string): string {
  return !folder || paths.some((path) => isWithin(path, folder))
    ? folder
    : closestFolder(paths, parentOf(folder));
}

function updateSaved(
  repo: string,
  branch: string,
  update: (file: TreeItem) => TreeItem | undefined,
) {
  const saved = savedBranch(repo, branch);
  if (!saved) return;
  const items = withFolders(
    saved.items.map(update).filter((item) => item !== undefined),
  );
  setSaved(repo, { ...saved, items });
}

/** The files among the items, and the folders that hold them. */
function withFolders(items: TreeItem[]): TreeItem[] {
  const files = items.filter(({ type }) => type !== "tree");
  const folders = new Set(files.flatMap(({ path }) => foldersOf(path)));
  return [
    ...[...folders].map((path) => ({ path, type: "tree" as const, sha: "" })),
    ...files,
  ];
}

function foldersOf(path: string): string[] {
  const folder = parentOf(path);
  return folder ? [folder, ...foldersOf(folder)] : [];
}

/**
 * Brings every added repository up to date, and deletes the songs of those that
 * were removed or are private when nobody is logged in. Rejects with the first problem,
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
  const results = await Promise.allSettled(
    repos.value.map((repo) => syncRepo(repo)),
  );
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}

/**
 * Brings a saved repository up to date if it isn't at this commit. Each device
 * asks GitHub for less when it's told what the latest is.
 */
export async function syncTo(repo: string, commit: string, latest?: Latest) {
  while (syncing.has(repo)) await syncing.get(repo)?.catch(() => {});
  const saved = savedRepo(repo);
  if (saved && saved.commit !== commit) await syncRepo(repo, latest);
}

export function syncRepo(repo: string, latest?: Latest): Promise<void> {
  if (!canSaveSongs()) return Promise.resolve();
  const running = syncing.get(repo);
  if (running) return running;
  const sync = download(repo, latest).finally(() => syncing.delete(repo));
  syncing.set(repo, sync);
  return sync;
}

async function fetchLatest(repo: string): Promise<Latest> {
  const { branch, isPrivate } = await fetchRepo(repo);
  return { branch, isPrivate, commit: await fetchCommit(repo, branch) };
}

async function download(repo: string, latest?: Latest): Promise<void> {
  const before = savedRepo(repo);
  const { branch, isPrivate, commit } = latest ?? (await fetchLatest(repo));
  const items =
    before?.commit === commit
      ? before.items
      : await followLinks(
          await fetchTree(repo, commit),
          before?.items ?? [],
          (link) => downloadSong(repo, { isPrivate, commit, ...link }),
        );

  // A link's own text is only the path it points to.
  const songs = items.filter((item) => isSong(item) && !item.link);
  const held = await savedShas(repo);
  const missing = songs.filter(({ sha }) => !held.has(sha));
  const downloadMissing = async () => {
    for (let song; (song = missing.shift());) {
      const source = { isPrivate, commit, ...song };
      const markdown = await downloadSong(repo, source);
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

/** Links can point to links, up to this many times. */
const MOST_LINKS_FOLLOWED = 8;

/**
 * Gives each symbolic link the sha of the file it points to, so it opens as
 * that file. A link to something that isn't in the tree keeps its own sha, and
 * opens from GitHub. Where they're already known, links' targets are taken from
 * the items of before, so only new or changed links are downloaded.
 */
async function followLinks(
  items: TreeItem[],
  before: TreeItem[],
  readLink: (link: { path: string; sha: string }) => Promise<string>,
): Promise<TreeItem[]> {
  const known = new Map(
    before.flatMap(({ link }) =>
      link?.target ? [[link.sha, link.target]] : [],
    ),
  );
  const links = await Promise.all(
    items.map(async (item) => {
      const { link } = item;
      if (!link) return item;
      const target =
        known.get(link.sha) ??
        (await readLink({ path: item.path, sha: link.sha })).trim();
      return { ...item, link: { sha: link.sha, target } };
    }),
  );
  const byPath = new Map(links.map((item) => [item.path, item]));
  return links.map((item) => {
    let found: TreeItem | undefined = item;
    for (let i = 0; found?.link && i < MOST_LINKS_FOLLOWED; i++) {
      const path = joinPath(parentOf(found.path), found.link.target!);
      found = path === undefined ? undefined : byPath.get(path);
    }
    return found && !found.link && found.type === "blob"
      ? { ...item, sha: found.sha }
      : item;
  });
}

/**
 * Joins a path, which may use "." and "..", to the folder it's relative to.
 * There's no path if it leaves the repository.
 */
function joinPath(folder: string, path: string) {
  if (path.startsWith("/")) return undefined;
  const names: string[] = [];
  for (const name of `${folder}/${path}`.split("/")) {
    if (name === "..") {
      if (!names.pop()) return undefined;
    } else if (name && name !== ".") names.push(name);
  }
  return names.join("/");
}

function mayKeep(repo: string, isPrivate = false) {
  return repos.value.includes(repo) && (!isPrivate || mayKeepPrivateSongs());
}

async function forget(repo: string) {
  const { [repo]: _, ...others } = library.value;
  library.value = others;
  await deleteSongs(repo);
}

function setSaved(repo: string, saved: SavedRepo) {
  library.value = { ...library.value, [repo]: saved };
}
