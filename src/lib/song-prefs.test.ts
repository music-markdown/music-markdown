import { setSongPrefs, songPrefs } from "./song-prefs.svelte.js";

const saved = () => JSON.parse(localStorage.getItem("songPrefs") ?? "{}");

describe("song preferences", () => {
  it("keeps each song's changes, in the format earlier versions saved", () => {
    setSongPrefs("o/r/main/a.md", { transpose: 2 });
    setSongPrefs("o/r/main/a.md", { columns: 3 });
    setSongPrefs("o/r/main/b.md", { zoom: 1.5 });

    expect(songPrefs("o/r/main/a.md")).toEqual({
      columns: 3,
      transpose: 2,
      zoom: 1,
      speed: 12,
    });
    expect(saved()).toEqual({
      "o/r/main/a.md": { columns: 3, transpose: 2 },
      "o/r/main/b.md": { zoom: 1.5 },
    });
  });

  it("forgets a song set back to the defaults", () => {
    setSongPrefs("o/r/main/c.md", { transpose: 2 });
    setSongPrefs("o/r/main/c.md", { transpose: 0 });

    expect(saved()).not.toHaveProperty(["o/r/main/c.md"]);
  });
});
