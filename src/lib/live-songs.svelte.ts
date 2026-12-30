import { SvelteMap } from "svelte/reactivity";
import type { LiveSongs } from "../worker/live.js";
import { accessToken, isLoggedIn } from "./account.svelte.js";
import { syncTo } from "./library.svelte.js";

const FIRST_RETRY = 1000;
const LAST_RETRY = 60_000;
/** Often enough that networks don't drop a quiet connection. */
const PING_INTERVAL = 30_000;

/** Songs come from GitHub with any edits from before this. */
const startedAt = Date.now();

const live = new SvelteMap<string, LiveSongs>();

/** The songs added to a branch in the last day, newest first. */
export function recentSongs(repo: string, branch: string): string[] {
  const latest = live.get(repo);
  return latest?.branch === branch ? latest.added.map(({ path }) => path) : [];
}

/** When a song was last edited, if that was since the app started. */
export function lastEdit(repo: string, branch: string, path: string) {
  const latest = live.get(repo);
  if (latest?.branch !== branch) return undefined;
  return latest.edited.find((song) => song.path === path && song.at > startedAt)
    ?.at;
}

/**
 * Keeps up with a repository while it's open, and calls back with the songs
 * that are added from now on. Returns a function that stops.
 */
export function listen(
  repo: string,
  onAdded: (branch: string, paths: string[]) => void,
): () => void {
  let socket: WebSocket;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let wait = FIRST_RETRY;
  let seen = Date.now();

  function connect() {
    clearTimeout(retry);
    socket?.close();
    const current = new WebSocket(
      `${location.origin.replace("http", "ws")}/live/${repo}`,
    );
    socket = current;
    let caughtUp = false;
    current.onopen = async () => {
      wait = FIRST_RETRY;
      // Only this app's own login goes to its server, not a personal token.
      if (isLoggedIn()) current.send(await accessToken());
    };
    current.onmessage = ({ data }) => {
      if (data === "pong") return;
      receive(JSON.parse(data), caughtUp);
      caughtUp = true;
    };
    current.onclose = () => {
      if (current !== socket) return;
      retry = setTimeout(connect, wait);
      wait = Math.min(wait * 2, LAST_RETRY);
    };
  }

  function receive(latest: LiveSongs, isChange: boolean) {
    live.set(repo, latest);
    const added = latest.added.filter(({ at }) => at > seen);
    if (added.length) {
      seen = added[0].at;
      onAdded(
        latest.branch,
        added.map(({ path }) => path),
      );
    }
    // What a new connection is told could be older than what's saved, so then
    // GitHub is asked for the latest.
    syncTo(repo, latest.commit, isChange ? latest : undefined).catch((error) =>
      console.error(`${repo} couldn't be updated:`, error),
    );
  }

  // A phone that slept can take minutes to notice that its connection is gone.
  function reconnect() {
    if (!document.hidden) connect();
  }

  connect();
  const ping = setInterval(() => {
    if (socket.readyState === WebSocket.OPEN) socket.send("ping");
  }, PING_INTERVAL);
  document.addEventListener("visibilitychange", reconnect);
  addEventListener("online", reconnect);

  return () => {
    document.removeEventListener("visibilitychange", reconnect);
    removeEventListener("online", reconnect);
    clearInterval(ping);
    clearTimeout(retry);
    socket.onclose = null;
    socket.close();
  };
}
