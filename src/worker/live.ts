import type {
  DurableObjectNamespace,
  DurableObjectState,
  WebSocket,
  WebSocketPair as Pair,
  WebSocketRequestResponsePair as ResponsePair,
} from "@cloudflare/workers-types";

// The package can also declare these globally, but that clashes with the DOM.
declare const WebSocketPair: typeof Pair;
declare const WebSocketRequestResponsePair: typeof ResponsePair;

export interface LiveEnv {
  GITHUB_WEBHOOK_SECRET: string;
  RELAY: DurableObjectNamespace;
}

/** What devices are told about a repository's default branch. */
export interface LiveSongs {
  branch: string;
  commit: string;
  isPrivate: boolean;
  /** The songs added in the last day, newest first. */
  added: Change[];
  /** The songs edited in the last day, newest first. */
  edited: Change[];
}

interface Change {
  path: string;
  at: number;
}

/** The parts of GitHub's push event that are used. */
export interface Push {
  ref: string;
  after: string;
  deleted: boolean;
  commits: { added: string[]; modified: string[]; removed: string[] }[];
  repository: { full_name: string; default_branch: string; private: boolean };
}

/** What a connection remembers while its relay is asleep. */
interface Listener {
  repo: string;
  mayRead: boolean;
}

const MOST_ADDED = 10;
const MOST_EDITED = 100;
const ONE_DAY = 24 * 60 * 60_000;
const LATEST = "latest";

/** Passes a change that GitHub tells of to the repository's relay. */
export async function receiveWebhook(request: Request, env: LiveEnv) {
  const body = await request.arrayBuffer();
  const signature = request.headers.get("X-Hub-Signature-256") ?? "";
  if (!(await isFromGitHub(env.GITHUB_WEBHOOK_SECRET, signature, body))) {
    return new Response("Wrong signature", { status: 401 });
  }
  if (request.headers.get("X-GitHub-Event") === "push") {
    const push: Push = JSON.parse(new TextDecoder().decode(body));
    const { full_name: repo, default_branch: branch } = push.repository;
    if (push.ref === `refs/heads/${branch}` && !push.deleted) {
      await relayFor(env, repo).fetch(request.url, {
        method: "POST",
        body: JSON.stringify(push),
      });
    }
  }
  return new Response(null, { status: 204 });
}

/** Connects a device to the relay of the repository in the address. */
export function listen(request: Request, env: LiveEnv) {
  const repo = /^\/live\/([\w.-]+\/[\w.-]+)$/.exec(
    new URL(request.url).pathname,
  )?.[1];
  if (!repo) return new Response("Not found", { status: 404 });
  if (request.headers.get("Upgrade") !== "websocket") {
    return new Response("This only takes WebSockets", { status: 426 });
  }
  return relayFor(env, repo).fetch(request.url, {
    headers: { Upgrade: "websocket" },
  }) as unknown as Promise<Response>;
}

/** Tells every device that has a repository open what's new in it. */
export class Relay {
  readonly #state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.#state = state;
    // Answered without waking the relay.
    state.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  async fetch(request: Request): Promise<Response> {
    if (request.method === "POST") {
      await this.#update(await request.json());
      return new Response(null, { status: 204 });
    }
    const [device, socket] = Object.values(new WebSocketPair());
    this.#state.acceptWebSocket(socket);
    const repo = new URL(request.url).pathname.replace("/live/", "");
    socket.serializeAttachment({ repo, mayRead: false } satisfies Listener);
    tell([socket], await this.#latest());
    return new Response(null, {
      status: 101,
      webSocket: device,
    } as ResponseInit);
  }

  /** A device sends its token to be told about a private repository. */
  async webSocketMessage(socket: WebSocket, token: string) {
    const latest = await this.#latest();
    const { repo, mayRead }: Listener = socket.deserializeAttachment();
    if (mayRead || latest?.isPrivate === false) return;
    const response = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "User-Agent": "Music-Markdown",
      },
    });
    if (!response.ok) return;
    socket.serializeAttachment({ repo, mayRead: true } satisfies Listener);
    tell([socket], latest);
  }

  async #update(push: Push) {
    const latest = afterPush(await this.#latest(), push, Date.now());
    await this.#state.storage.put(LATEST, latest);
    tell(this.#state.getWebSockets(), latest);
  }

  #latest() {
    return this.#state.storage.get<LiveSongs>(LATEST);
  }
}

export function afterPush(
  before: LiveSongs | undefined,
  { after, commits, repository }: Push,
  at: number,
): LiveSongs {
  let added = before?.added ?? [];
  for (const commit of commits) {
    const changed = new Set([...commit.added, ...commit.removed]);
    added = [
      ...commit.added.filter(isSong).map((path) => ({ path, at })),
      ...added.filter(({ path }) => !changed.has(path)),
    ];
  }
  const modified = new Set(
    commits.flatMap(({ modified }) => modified).filter(isSong),
  );
  const edited = [
    ...[...modified].map((path) => ({ path, at })),
    ...(before?.edited ?? []).filter(({ path }) => !modified.has(path)),
  ];
  return {
    branch: repository.default_branch,
    commit: after,
    isPrivate: repository.private,
    added: added.slice(0, MOST_ADDED),
    edited: edited.slice(0, MOST_EDITED),
  };
}

function isSong(path: string) {
  return /\.md$/i.test(path);
}

function tell(sockets: WebSocket[], latest: LiveSongs | undefined) {
  if (!latest) return;
  const isRecent = ({ at }: Change) => at > Date.now() - ONE_DAY;
  const message = JSON.stringify({
    ...latest,
    added: latest.added.filter(isRecent),
    edited: latest.edited.filter(isRecent),
  } satisfies LiveSongs);
  for (const socket of sockets) {
    const { mayRead }: Listener = socket.deserializeAttachment();
    if (mayRead || !latest.isPrivate) socket.send(message);
  }
}

/** GitHub ignores capitals in names, so links to a repository can differ. */
function relayFor(env: LiveEnv, repo: string) {
  return env.RELAY.getByName(repo.toLowerCase());
}

async function isFromGitHub(
  secret: string,
  signature: string,
  body: ArrayBuffer,
) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const digits = signature.replace("sha256=", "").match(/../g) ?? [];
  const bytes = Uint8Array.from(digits, (pair) => parseInt(pair, 16));
  return crypto.subtle.verify("HMAC", key, bytes, body);
}
