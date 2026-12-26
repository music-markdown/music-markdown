import { APP_TITLE, getPageTitle, getSongTitle } from "./song-title.js";

describe("getSongTitle", () => {
  it("returns the first h1", () => {
    const source =
      "# Alison Krauss - When You Say Nothing At All\n\n## Verse 1\n\n# Second";
    expect(getSongTitle(source)).toEqual(
      "Alison Krauss - When You Say Nothing At All",
    );
  });

  it("supports setext headings", () => {
    expect(getSongTitle("Song Title\n===\n")).toEqual("Song Title");
  });

  it("strips inline formatting", () => {
    expect(getSongTitle("# **Bold** _Song_ `x`")).toEqual("Bold Song x");
  });

  it("ignores # lines in code fences", () => {
    const source = "```\n# not a title\n```\n\n# Real Title";
    expect(getSongTitle(source)).toEqual("Real Title");
  });

  it("ignores front matter", () => {
    const source = "---\nyouTubeId: abc123\n---\n\n# Real Title";
    expect(getSongTitle(source)).toEqual("Real Title");
  });

  it("returns undefined without an h1", () => {
    expect(getSongTitle("## Only h2\n\nlyrics")).toBeUndefined();
    expect(getSongTitle("")).toBeUndefined();
    expect(getSongTitle("#")).toBeUndefined();
  });
});

describe("getPageTitle", () => {
  it("appends the app name to the song title", () => {
    expect(getPageTitle("Song")).toEqual(`Song | ${APP_TITLE}`);
  });

  it("falls back to the app name", () => {
    expect(getPageTitle(undefined)).toEqual(APP_TITLE);
  });
});
