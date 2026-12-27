import { Base64 } from "js-base64";
import { isSong } from "./github.js";
import {
  folderItems,
  openSong,
  publishSong,
  savedRepo,
  syncLibrary,
} from "./library.svelte.js";
import { repos } from "./repos.svelte.js";
import { gitHubToken } from "./settings.svelte.js";

type Files = Record<string, string>;

/** Repositories on a stand-in for GitHub, whose shas are "sha of" the text. */
let gitHub: Record<
  string,
  { isPrivate: boolean; commit: number; files: Files; links?: Files }
>;
let online: boolean;
let downloads: string[];
let beforeDownload: () => Promise<unknown> | undefined;

const shaOf = (text: string) => Base64.encodeURI(text);

async function answer(request: Request): Promise<Response> {
  if (!online) throw new TypeError("offline");
  const { hostname, pathname } = new URL(request.url);
  const parts = pathname.split("/").slice(1).map(decodeURIComponent);
  const isRaw = hostname === "raw.githubusercontent.com";
  const [owner, name, ...rest] = isRaw ? parts : parts.slice(1);
  const repo = gitHub[`${owner}/${name}`];
  const missing = new Response("{}", { status: 404 });
  if (!repo) return missing;
  const { files, links = {} } = repo;

  if (isRaw) {
    if (repo.isPrivate) return missing;
    const path = rest.slice(1).join("/");
    downloads.push(path);
    await beforeDownload();
    // Like GitHub's file server, a link's text is the path it points to.
    return new Response(links[path] ?? files[path]);
  }
  if (repo.isPrivate && !request.headers.has("Authorization")) return missing;
  const path = rest.slice(1).join("/");
  switch (rest[0]) {
    case undefined:
      return Response.json({ default_branch: "main", private: repo.isPrivate });
    case "branches":
      return Response.json({ commit: { sha: `commit-${repo.commit}` } });
    case "git": {
      if (rest[1] === "blobs") {
        downloads.push(rest[2]);
        return Response.json({
          content: Base64.encode(Base64.decode(rest[2])),
        });
      }
      const folders = Object.keys(files)
        .filter((path) => path.includes("/"))
        .map((path) => ({ path: path.split("/")[0], type: "tree", sha: "" }));
      const songs = Object.entries(files).map(([path, text]) => ({
        path,
        mode: "100644",
        type: "blob",
        sha: shaOf(text),
      }));
      const symbolicLinks = Object.entries(links).map(([path, target]) => ({
        path,
        mode: "120000",
        type: "blob",
        sha: shaOf(target),
      }));
      return Response.json({ tree: [...folders, ...songs, ...symbolicLinks] });
    }
    case "contents": {
      if (request.method === "PUT") {
        files[path] = Base64.decode((await request.json()).content);
        repo.commit++;
      }
      const sha = shaOf(files[path]);
      return Response.json({
        type: "file",
        content:
          request.method === "PUT" ? { sha } : Base64.encode(files[path]),
        sha,
      });
    }
  }
  return missing;
}

/** jsdom has no Cache Storage. */
function fakeCaches() {
  const stores = new Map<string, Map<string, string>>();
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, string>();
    stores.set(name, store);
    return {
      put: async (key: string, response: Response) =>
        void store.set(key, await response.text()),
      keys: async () =>
        [...store.keys()].map((key) => ({ url: `https://localhost${key}` })),
      delete: async (key: string) => store.delete(key),
    };
  };
  return {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (key: string, { cacheName }: { cacheName: string }) => {
      const text = stores.get(cacheName)?.get(key);
      return text === undefined ? undefined : new Response(text);
    },
  };
}

const open = async (repo: string, path: string) =>
  (await openSong(repo, "main", path)).markdown;

describe("songs of added repositories", () => {
  beforeEach(async () => {
    vi.stubGlobal("fetch", answer);
    vi.stubGlobal("caches", fakeCaches());
    online = true;
    downloads = [];
    beforeDownload = () => undefined;
    gitHub = {
      "o/public": {
        isPrivate: false,
        commit: 1,
        files: { "a.md": "# A", "Folk/b.md": "# 海", LICENSE: "MIT" },
      },
      "o/private": { isPrivate: true, commit: 1, files: { "p.md": "# P" } },
    };
    gitHubToken.value = "token";
    repos.value = [];
    await syncLibrary();
    repos.value = ["o/public", "o/private"];
    await syncLibrary();
  });

  it("open without a connection, though never opened before", async () => {
    online = false;
    expect(await open("o/public", "Folk/b.md")).toEqual("# 海");
    expect(await open("o/private", "p.md")).toEqual("# P");
    const items = folderItems(savedRepo("o/public")!, "");
    expect(items.map(({ name }) => name)).toEqual(["Folk", "a.md", "LICENSE"]);
  });

  it("open a symbolic link as the song it points to", async () => {
    gitHub["o/public"].links = {
      "Short.md": "a.md",
      "Folk/up.md": "../a.md",
      "Chain.md": "Short.md",
      "Gone.md": "nowhere.md",
      "Outside.md": "../a.md",
    };
    gitHub["o/public"].commit++;
    await syncLibrary();
    online = false;
    expect(await open("o/public", "Short.md")).toEqual("# A");
    expect(await open("o/public", "Folk/up.md")).toEqual("# A");
    expect(await open("o/public", "Chain.md")).toEqual("# A");
    // These aren't on the device, so they're opened from GitHub.
    await expect(open("o/public", "Gone.md")).rejects.toThrow(/reached/);
    await expect(open("o/public", "Outside.md")).rejects.toThrow(/reached/);
  });

  it("list symbolic links among the songs", async () => {
    gitHub["o/public"].links = { "Short.md": "a.md" };
    gitHub["o/public"].commit++;
    await syncLibrary();
    const songs = savedRepo("o/public")!.items.filter(isSong);
    expect(songs.map(({ path }) => path)).toContain("Short.md");
  });

  it("download a symbolic link only when it changes", async () => {
    gitHub["o/public"].links = { "Short.md": "a.md" };
    gitHub["o/public"].commit++;
    await syncLibrary();
    downloads = [];
    gitHub["o/public"].files["a.md"] = "# A2";
    gitHub["o/public"].commit++;
    await syncLibrary();
    expect(downloads).toEqual(["a.md"]);
    online = false;
    expect(await open("o/public", "Short.md")).toEqual("# A2");
  });

  it("download again only when they change", async () => {
    downloads = [];
    gitHub["o/public"].files["a.md"] = "# A2";
    gitHub["o/public"].commit++;
    await syncLibrary();
    expect(downloads).toEqual(["a.md"]);
    expect(await open("o/public", "a.md")).toEqual("# A2");
  });

  it("are deleted with their repository", async () => {
    repos.value = ["o/private"];
    await syncLibrary();
    expect(await caches.keys()).toEqual(["songs:o/private"]);
    online = false;
    await expect(open("o/public", "a.md")).rejects.toThrow(/can't be reached/);
  });

  it("are deleted without a token only if they're private", async () => {
    gitHubToken.value = "";
    await expect(syncLibrary()).rejects.toThrow(/wasn't found/);
    expect(savedRepo("o/private")).toBeUndefined();
    expect(await caches.keys()).toEqual(["songs:o/public"]);
  });

  it("keep a change saved while they're updating", async () => {
    gitHub["o/public"].files["Folk/b.md"] = "# B2";
    gitHub["o/public"].commit++;
    beforeDownload = () => {
      beforeDownload = () => undefined;
      return publishSong("o/public", "main", "a.md", { markdown: "# Mine" });
    };
    await syncLibrary();
    online = false;
    expect(await open("o/public", "a.md")).toEqual("# Mine");
    expect(await open("o/public", "Folk/b.md")).toEqual("# B2");
  });

  it("include other people's changes from just before a save", async () => {
    gitHub["o/public"].files["Folk/b.md"] = "# B2";
    gitHub["o/public"].commit++;
    await publishSong("o/public", "main", "a.md", { markdown: "# Mine" });
    await syncLibrary();
    expect(await open("o/public", "Folk/b.md")).toEqual("# B2");
  });
});

it("doesn't keep a song from a repository that wasn't added", async () => {
  vi.stubGlobal("caches", fakeCaches());
  repos.value = [];
  expect(await open("o/public", "a.md")).toBeDefined();
  expect(await caches.keys()).toEqual([]);
});
