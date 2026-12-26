import { Base64 } from "js-base64";
import {
  ConflictError,
  fetchFolder,
  fetchSong,
  fetchSongPaths,
  gitHubApiFetch,
  isValidGithubToken,
  saveSong,
} from "./github.js";

const fetch = vi.fn<typeof globalThis.fetch>();
vi.stubGlobal("fetch", fetch);

describe("GitHub API", () => {
  beforeEach(() => fetch.mockReset());

  test("isValidGithubToken returns true on valid legacy token", () => {
    const token = "ff34885a8624460a855540c6592698d2f1812843";
    expect(isValidGithubToken(token)).toEqual(true);
  });

  test("isValidGithubToken returns true on valid token (classic)", () => {
    const token = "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";
    expect(isValidGithubToken(token)).toEqual(true);
  });

  test("isValidGithubToken returns true on valid fine-grained token", () => {
    const token =
      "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";
    expect(isValidGithubToken(token)).toEqual(true);
  });

  test("isValidGithubToken returns false when token is null", () => {
    const token = null;
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when token is empty", () => {
    const token = "";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when legacy token is less than 40 chars long", () => {
    const token = "ff34885a8624460a855540c6592698d2f181284";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when token is less than 36 chars long", () => {
    const token = "ghp_wmggJcNUP5a4k9bPLvHYp5e5lZ4Dt92TmhC";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when legacy token is more than 40 chars long", () => {
    const token = "ff34885a8624460a855540c6592698d2f18128433";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when token is more than 40 chars long", () => {
    const token = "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a";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when legacy token contains non hex char", () => {
    const token = "ff34885a8624460a855540c6592698d2f181284g";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when token contains non base64 char", () => {
    const token = "ghp_wmggJcNUP5a4k9bPLvHYp5e5lZ4Dt92TmhC-";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("isValidGithubToken returns false when token is not prefixed with ghp_", () => {
    const token = "gha_wmggJcNUP5a4k9bPLvHYp5e5lZ4Dt92TmhCL";
    expect(isValidGithubToken(token)).toEqual(false);
  });

  test("gitHubApiFetch attaches token when it is provided", async () => {
    const expectedToken = "music-markdown-github-token";
    fetch.mockResolvedValue(new Response());
    await gitHubApiFetch("/some/path", { gitHubToken: expectedToken });
    const request = fetch.mock.calls[0][0] as Request;
    expect(request.headers.get("Authorization")).toContain(expectedToken);
  });

  test("fetchSong decodes the song, whatever its name and language", async () => {
    fetch.mockResolvedValue(
      Response.json({
        type: "file",
        content: Base64.encode("# 海阔天空"),
        sha: "1",
      }),
    );
    await expect(
      fetchSong("o/r", "main", "Rock & Roll/Who? #1.md", ""),
    ).resolves.toEqual({ markdown: "# 海阔天空", sha: "1" });
    const { url } = fetch.mock.calls[0][0] as Request;
    expect(new URL(url).pathname).toEqual(
      "/repos/o/r/contents/Rock%20%26%20Roll/Who%3F%20%231.md",
    );
  });

  test("fetchSong explains a missing song", async () => {
    fetch.mockResolvedValue(new Response("{}", { status: 404 }));
    await expect(fetchSong("o/r", "main", "a.md", "")).rejects.toThrow(
      /wasn't found/,
    );
  });

  test("saveSong replaces the version it was given and returns the new one", async () => {
    fetch.mockResolvedValue(Response.json({ content: { sha: "2" } }));
    await expect(
      saveSong("o/r", "main", "a.md", { markdown: "# 海", sha: "1" }, "token"),
    ).resolves.toEqual("2");
    const body = await (fetch.mock.calls[0][0] as Request).json();
    expect(body).toMatchObject({ branch: "main", sha: "1" });
    expect(Base64.decode(body.content)).toEqual("# 海");
  });

  test.each([
    ["a song changed on GitHub", 409, "1"],
    ["a new song whose name is taken", 422, undefined],
  ])("saveSong won't overwrite %s", async (_, status, sha) => {
    fetch.mockResolvedValue(new Response("{}", { status }));
    await expect(
      saveSong("o/r", "main", "a.md", { markdown: "", sha }, "token"),
    ).rejects.toThrow(ConflictError);
  });

  test("fetchFolder lists folders first, each in alphabetical order", async () => {
    fetch.mockResolvedValue(
      Response.json([
        { name: "b.md", type: "file" },
        { name: "Zydeco", type: "dir" },
        { name: "a.md", type: "file" },
        { name: "Folk", type: "dir" },
      ]),
    );
    const items = await fetchFolder("o/r", "main", "", "");
    expect(items.map(({ name }) => name)).toEqual([
      "Folk",
      "Zydeco",
      "a.md",
      "b.md",
    ]);
  });

  test("fetchSongPaths leaves out folders and other files", async () => {
    fetch.mockResolvedValue(
      Response.json({
        tree: [
          { path: "Folk", type: "tree" },
          { path: "Folk/a.md", type: "blob" },
          { path: "LICENSE", type: "blob" },
        ],
      }),
    );
    await expect(fetchSongPaths("o/r", "main", "")).resolves.toEqual([
      "Folk/a.md",
    ]);
  });
});
