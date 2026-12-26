import { folderAddress, parentOf, songAddress } from "./addresses.js";
import { parseRepo } from "./repos.svelte.js";

describe("addresses", () => {
  it("escapes names, but not the slashes between them", () => {
    expect(songAddress("o/r", "fix/tabs", "Folk/Who? #1.md")).toEqual(
      "/repos/o/r/viewer/fix%2Ftabs/Folk/Who%3F%20%231.md",
    );
  });

  it("leaves the path off at the top of a repository", () => {
    expect(folderAddress("o/r", "main")).toEqual("/repos/o/r/browser/main");
    expect(folderAddress("o/r", "main", parentOf("song.md"))).toEqual(
      "/repos/o/r/browser/main",
    );
  });
});

describe("parseRepo", () => {
  it.each([
    "o-1/my.songs",
    " o-1/my.songs ",
    "github.com/o-1/my.songs",
    "https://github.com/o-1/my.songs.git",
    "https://github.com/o-1/my.songs/tree/main/Folk",
  ])("reads %s", (text) => {
    expect(parseRepo(text)).toEqual("o-1/my.songs");
  });

  it.each(["", "songs", "https://example.com/o/r", "o/"])(
    "rejects %j",
    (text) => {
      expect(parseRepo(text)).toBeUndefined();
    },
  );
});
