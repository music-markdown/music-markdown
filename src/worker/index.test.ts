// @vitest-environment node
import type { DurableObjectNamespace } from "@cloudflare/workers-types";
import worker from "./index.js";

const env = {
  GITHUB_CLIENT_ID: "id",
  GITHUB_CLIENT_SECRET: "secret",
  GITHUB_WEBHOOK_SECRET: "webhook secret",
  RELAY: {} as DurableObjectNamespace,
};
const gitHub = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", gitHub);

const TOKENS = {
  access_token: "access",
  expires_in: 28800,
  refresh_token: "renewal-2",
  refresh_token_expires_in: 15724800,
};

function visit(path: string, init: RequestInit = {}) {
  return worker.fetch(new Request(`https://musicmd.app${path}`, init), env);
}

/** The cookies a browser would send back, by name. */
function cookiesFrom(response: Response) {
  return Object.fromEntries(
    response.headers
      .getSetCookie()
      .filter((text) => !text.includes("Max-Age=0"))
      .map((text) => [text.split("=")[0], text.split(";")[0]]),
  );
}

async function leaveForGitHub(returnTo: string) {
  const response = await visit(
    `/auth/login?return=${encodeURIComponent(returnTo)}`,
  );
  const state = new URL(response.headers.get("Location")!).searchParams.get(
    "state",
  );
  return { state, Cookie: cookiesFrom(response)["login-attempt"] };
}

describe("logging in", () => {
  beforeEach(() => {
    gitHub.mockReset();
    gitHub.mockImplementation(async () => Response.json(TOKENS));
  });

  it("returns to the same page with a renewal cookie scripts can't read", async () => {
    const { state, Cookie } = await leaveForGitHub("/repos/o/r?transpose=2");
    const response = await visit(`/auth/callback?code=c&state=${state}`, {
      headers: { Cookie },
    });
    expect(response.headers.get("Location")).toEqual("/repos/o/r?transpose=2");
    const renewal = response.headers
      .getSetCookie()
      .find((text) => text.startsWith("login-renewal=renewal-2"));
    expect(renewal).toMatch(/HttpOnly; SameSite=Strict; Secure/);
  });

  it("ignores a callback that this browser didn't ask for", async () => {
    const { Cookie } = await leaveForGitHub("/");
    const response = await visit("/auth/callback?code=c&state=other", {
      headers: { Cookie },
    });
    expect(gitHub).not.toHaveBeenCalled();
    expect(cookiesFrom(response)).toEqual({});
  });

  it.each(["https://example.com/", "//example.com", "/\\example.com"])(
    "doesn't send anyone on to %s",
    async (address) => {
      const { state, Cookie } = await leaveForGitHub(address);
      const response = await visit(`/auth/callback?code=c&state=${state}`, {
        headers: { Cookie },
      });
      expect(response.headers.get("Location")).toEqual("/");
    },
  );

  it("comes back without a login when it's turned down", async () => {
    const { state, Cookie } = await leaveForGitHub("/");
    const response = await visit(
      `/auth/callback?error=access_denied&state=${state}`,
      { headers: { Cookie } },
    );
    expect(response.status).toEqual(302);
    expect(cookiesFrom(response)).toEqual({});
  });
});

describe("renewing", () => {
  const init = {
    method: "POST",
    headers: { Cookie: "login-renewal=renewal-1" },
  };

  it("gives the page a token and keeps the next renewal key", async () => {
    gitHub.mockResolvedValue(Response.json(TOKENS));
    const response = await visit("/auth/token", init);
    await expect(response.json()).resolves.toEqual({
      token: "access",
      seconds: 28800,
    });
    expect(cookiesFrom(response)["login-renewal"]).toContain("renewal-2");
  });

  it("says when the login has ended", async () => {
    gitHub.mockResolvedValue(Response.json({ error: "bad_refresh_token" }));
    const response = await visit("/auth/token", init);
    expect(response.status).toEqual(401);
  });

  it("keeps the login when GitHub is having trouble", async () => {
    gitHub.mockResolvedValue(new Response("", { status: 503 }));
    await expect(visit("/auth/token", init)).rejects.toThrow("503");
  });
});

it("revokes the token on the way out", async () => {
  gitHub.mockResolvedValue(new Response(null, { status: 204 }));
  const response = await visit("/auth/logout", {
    method: "POST",
    headers: { Cookie: "login-renewal=renewal-1" },
    body: "access",
  });
  const [address, init] = gitHub.mock.calls.at(-1)!;
  expect(address).toEqual("https://api.github.com/applications/id/token");
  expect(init).toMatchObject({
    method: "DELETE",
    body: JSON.stringify({ access_token: "access" }),
  });
  expect(response.headers.getSetCookie()[0]).toContain("Max-Age=0");
});
