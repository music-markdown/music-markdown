/** Names the caches holding each saved repository's songs. */
export const SONGS = "songs:";

// Songs are kept under the sha of their content, so one that hasn't changed is
// never downloaded again.
const key = (sha: string) => `/${sha}`;

/** Browsers only offer storage to pages served securely, or from localhost. */
export function canSaveSongs() {
  return "caches" in globalThis;
}

export async function reposWithSongs() {
  const names = await caches.keys();
  return names
    .filter((name) => name.startsWith(SONGS))
    .map((name) => name.slice(SONGS.length));
}

export async function readSong(repo: string, sha: string) {
  const found = await caches.match(key(sha), { cacheName: SONGS + repo });
  return found?.text();
}

export async function writeSong(repo: string, sha: string, markdown: string) {
  const songs = await caches.open(SONGS + repo);
  await songs.put(key(sha), new Response(markdown));
}

export async function savedShas(repo: string): Promise<Set<string>> {
  const songs = await caches.open(SONGS + repo);
  const requests = await songs.keys();
  return new Set(
    requests.map(({ url }) => new URL(url).pathname.slice(key("").length)),
  );
}

export async function deleteSong(repo: string, sha: string) {
  const songs = await caches.open(SONGS + repo);
  await songs.delete(key(sha));
}

export async function deleteSongs(repo: string) {
  await caches.delete(SONGS + repo);
}
