import { listen, type LiveEnv, receiveWebhook } from "./live.js";

export { Relay } from "./live.js";

/** Logs people in with GitHub, which won't let a web page do it alone. */
interface Env extends LiveEnv {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
}

interface Tokens {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_token_expires_in: number;
}

/** What has to survive the trip to GitHub and back. */
interface Attempt {
  state: string;
  verifier: string;
  returnTo: string;
}

const ATTEMPT = "login-attempt";
const ATTEMPT_SECONDS = 600;
/** Renews the login. Scripts on the page can't read it. */
const RENEWAL = "login-renewal";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    switch (`${request.method} ${pathname}`) {
      case "GET /auth/login":
        return startLogin(request, env);
      case "GET /auth/callback":
        return finishLogin(request, env);
      case "POST /auth/token":
        return renewToken(request, env);
      case "POST /auth/logout":
        return logOut(request, env);
      case "POST /live":
        return receiveWebhook(request, env);
    }
    if (pathname.startsWith("/live/")) return listen(request, env);
    return new Response("Not found", { status: 404 });
  },
};

async function startLogin(request: Request, env: Env) {
  const { origin, searchParams } = new URL(request.url);
  const attempt: Attempt = {
    state: randomText(),
    verifier: randomText(),
    returnTo: searchParams.get("return") ?? "/",
  };
  const address = new URL("https://github.com/login/oauth/authorize");
  address.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${origin}/auth/callback`,
    state: attempt.state,
    code_challenge: await sha256(attempt.verifier),
    code_challenge_method: "S256",
  }).toString();
  return redirect(address.href, [
    cookie(request, ATTEMPT, JSON.stringify(attempt), {
      seconds: ATTEMPT_SECONDS,
      // GitHub sends people back from another site.
      sameSite: "Lax",
    }),
  ]);
}

async function finishLogin(request: Request, env: Env) {
  const { origin, searchParams } = new URL(request.url);
  const attempt: Attempt | undefined = JSON.parse(
    readCookie(request, ATTEMPT) ?? "null",
  );
  if (!attempt || searchParams.get("state") !== attempt.state) {
    return redirect("/");
  }
  const cookies = [clearCookie(request, ATTEMPT)];
  const code = searchParams.get("code");
  const tokens =
    code &&
    (await requestTokens(env, {
      code,
      redirect_uri: `${origin}/auth/callback`,
      code_verifier: attempt.verifier,
    }));
  if (tokens) cookies.push(renewalCookie(request, tokens));
  return redirect(pathWithin(origin, attempt.returnTo), cookies);
}

async function renewToken(request: Request, env: Env) {
  const renewal = readCookie(request, RENEWAL);
  const tokens =
    renewal &&
    (await requestTokens(env, {
      grant_type: "refresh_token",
      refresh_token: renewal,
    }));
  if (!tokens) {
    return respond(401, [clearCookie(request, RENEWAL)]);
  }
  return respond(200, [renewalCookie(request, tokens)], {
    token: tokens.access_token,
    seconds: tokens.expires_in,
  });
}

async function logOut(request: Request, env: Env) {
  // The cookie shows that this came from the app, not from another site.
  if (!readCookie(request, RENEWAL)) return respond(204);
  const { GITHUB_CLIENT_ID: id, GITHUB_CLIENT_SECRET: secret } = env;
  const response = await fetch(
    `https://api.github.com/applications/${id}/token`,
    {
      method: "DELETE",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Basic ${btoa(`${id}:${secret}`)}`,
        "User-Agent": "Music-Markdown",
      },
      body: JSON.stringify({ access_token: await request.text() }),
    },
  );
  if (!response.ok) {
    console.error("GitHub didn't revoke the token:", response.status);
  }
  return respond(204, [clearCookie(request, RENEWAL)]);
}

/** Returns nothing if GitHub turns the request down, such as an expired login. */
async function requestTokens(
  env: Env,
  grant: Record<string, string>,
): Promise<Tokens | undefined> {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      ...grant,
    }),
  });
  if (!response.ok) throw new Error(`GitHub login failed: ${response.status}`);
  const result: Tokens | { error: string } = await response.json();
  if (!("error" in result)) return result;
  console.error("GitHub refused the login:", result.error);
}

/** Never sends anyone to another site, whatever the link they followed says. */
function pathWithin(origin: string, path: string) {
  const address = URL.parse(path, origin);
  return address?.origin === origin ? address.pathname + address.search : "/";
}

function redirect(location: string, cookies: string[] = []) {
  const response = respond(302, cookies);
  response.headers.set("Location", location);
  return response;
}

function respond(status: number, cookies: string[] = [], body?: object) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  for (const text of cookies) headers.append("Set-Cookie", text);
  if (body) headers.set("Content-Type", "application/json");
  return new Response(body && JSON.stringify(body), { status, headers });
}

function renewalCookie(request: Request, tokens: Tokens) {
  return cookie(request, RENEWAL, tokens.refresh_token, {
    seconds: tokens.refresh_token_expires_in,
    sameSite: "Strict",
  });
}

function clearCookie(request: Request, name: string) {
  return cookie(request, name, "", { seconds: 0, sameSite: "Strict" });
}

function cookie(
  request: Request,
  name: string,
  value: string,
  { seconds, sameSite }: { seconds: number; sameSite: "Lax" | "Strict" },
) {
  // Safari won't keep a secure cookie from localhost.
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/auth; Max-Age=${seconds}; HttpOnly; SameSite=${sameSite}${secure}`;
}

function readCookie(request: Request, name: string) {
  for (const pair of (request.headers.get("Cookie") ?? "").split("; ")) {
    if (pair.startsWith(`${name}=`)) {
      return decodeURIComponent(pair.slice(name.length + 1));
    }
  }
}

function randomText() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function sha256(text: string) {
  const bytes = new TextEncoder().encode(text);
  return base64Url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  );
}

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
