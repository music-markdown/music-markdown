import {
  accessToken,
  finishLogin,
  isLoggedIn,
  logOut,
  mayKeepPrivateSongs,
  useToken,
} from "./account.svelte.js";
import { gitHubToken } from "./settings.svelte.js";

const HOUR = 3_600_000;
const server = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", server);
// jsdom has no Web Locks.
vi.stubGlobal("navigator", {
  locks: { request: (_: string, run: () => unknown) => run() },
});

const grant = (token: string) => Response.json({ token, seconds: 8 * 3600 });

async function logInAs(token: string) {
  sessionStorage.setItem("returning-from-login", "yes");
  server.mockResolvedValueOnce(grant(token));
  await finishLogin();
}

describe("account", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    server.mockReset();
    useToken("ghp_old");
    await logInAs("first");
  });
  afterEach(() => vi.useRealTimers());

  it("uses the login in place of the token there was", async () => {
    await expect(accessToken()).resolves.toEqual("first");
    expect(gitHubToken.value).toEqual("");
  });

  it("makes requests wait for a login that's finishing", async () => {
    await expect(
      Promise.all([logInAs("second"), accessToken()]),
    ).resolves.toEqual([undefined, "second"]);
  });

  it("renews once when several requests find it has run out", async () => {
    vi.advanceTimersByTime(8 * HOUR);
    server.mockResolvedValueOnce(grant("second"));
    const tokens = await Promise.all([accessToken(), accessToken()]);
    expect(tokens).toEqual(["second", "second"]);
  });

  it("uses a renewal from another tab", async () => {
    vi.advanceTimersByTime(8 * HOUR);
    const login = { token: "other tab", expiresAt: Date.now() + HOUR };
    localStorage.setItem("login", JSON.stringify(login));
    await expect(accessToken()).resolves.toEqual("other tab");
  });

  it("carries on without a login that has ended, keeping private songs", async () => {
    vi.advanceTimersByTime(8 * HOUR);
    server.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(accessToken()).resolves.toEqual("");
    expect(isLoggedIn()).toBe(false);
    expect(mayKeepPrivateSongs()).toBe(true);
  });

  it("stays logged in when it can't be renewed offline", async () => {
    vi.advanceTimersByTime(8 * HOUR);
    server.mockRejectedValueOnce(new TypeError("offline"));
    await expect(accessToken()).rejects.toThrow(/offline/);
    expect(isLoggedIn()).toBe(true);
  });

  it("gives up private songs after logging out", async () => {
    server.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await logOut();
    expect(mayKeepPrivateSongs()).toBe(false);
  });

  it("uses a token instead of the login once there is one", async () => {
    useToken("ghp_new");
    await expect(accessToken()).resolves.toEqual("ghp_new");
    expect(isLoggedIn()).toBe(false);
  });
});
