import { gitHubToken } from "./settings.svelte.js";
import { Stored } from "./stored.svelte.js";

interface Login {
  token: string;
  expiresAt: number;
}

/** GitHub's page for choosing the repositories the app can use. */
export const CHOOSE_REPOSITORIES =
  "https://github.com/apps/musicmd-app/installations/new";

const RETURNING = "returning-from-login";
/** Renewed a little early, so it doesn't run out during a request. */
const RENEW_EARLY = 5 * 60_000;

const login = new Stored<Login | "expired" | null>("login", null);

const loggedIn = $derived(login.value !== null && login.value !== "expired");
const account = $derived(loggedIn ? "login" : gitHubToken.value);

let finishing: Promise<unknown> | undefined;
let renewing: Promise<string> | undefined;

// Another tab may log out, or renew the login.
addEventListener("storage", ({ key }) => {
  if (key === "login") login.reload();
});

export function isLoggedIn() {
  return loggedIn;
}

/** Changes when requests start being made as someone else, but not on renewal. */
export function currentAccount() {
  return account;
}

/** An expired login still counts, so that being away doesn't cost anyone songs. */
export function mayKeepPrivateSongs() {
  return login.value !== null || !!gitHubToken.value;
}

/** The token for a request to GitHub, or "" for one that isn't as anybody. */
export async function accessToken(): Promise<string> {
  // Read before waiting, so that effects making requests run again when it changes.
  void account;
  await finishing;
  if (account !== "login") return account;
  const { token, expiresAt } = login.value as Login;
  if (!isEnding(expiresAt)) return token;
  return (renewing ??= renewOnce().finally(() => (renewing = undefined)));
}

/** Leaves for GitHub, which sends people back to where they were. */
export function logIn() {
  sessionStorage.setItem(RETURNING, "yes");
  const here = encodeURIComponent(location.pathname + location.search);
  location.assign(`/auth/login?return=${here}`);
}

/**
 * Whether a login that was started has worked, or nothing if there wasn't one.
 * Requests to GitHub wait for it.
 */
export function finishLogin(): Promise<boolean | undefined> {
  const finished = finish();
  finishing = finished.catch(() => {});
  return finished;
}

async function finish() {
  if (!sessionStorage.getItem(RETURNING)) return undefined;
  sessionStorage.removeItem(RETURNING);
  const renewed = await requestLogin();
  if (!renewed) return false;
  login.value = renewed;
  gitHubToken.value = "";
  return true;
}

export async function logOut() {
  const response = await reachLogin("/auth/logout", await accessToken());
  if (!response.ok) throw new Error("You couldn't be logged out. Try again.");
  login.value = null;
}

export function useToken(token: string) {
  gitHubToken.value = token;
  if (token) login.value = null;
}

/** Each renewal key works once, so tabs take turns and share the result. */
function renewOnce(): Promise<string> {
  return navigator.locks.request("login", async () => {
    login.reload();
    if (loggedIn && isEnding((login.value as Login).expiresAt)) {
      login.value = (await requestLogin()) ?? "expired";
    }
    return loggedIn ? (login.value as Login).token : gitHubToken.value;
  });
}

function isEnding(expiresAt: number) {
  return Date.now() > expiresAt - RENEW_EARLY;
}

async function requestLogin(): Promise<Login | undefined> {
  const response = await reachLogin("/auth/token");
  if (response.status === 401) return undefined;
  if (!response.ok) throw new Error("Your GitHub login couldn't be renewed.");
  const { token, seconds } = await response.json();
  return { token, expiresAt: Date.now() + seconds * 1000 };
}

async function reachLogin(path: string, body?: string) {
  try {
    return await fetch(path, { method: "POST", body });
  } catch (error) {
    throw new Error("GitHub can't be reached. You may be offline.", {
      cause: error,
    });
  }
}
