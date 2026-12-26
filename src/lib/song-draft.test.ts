import { SongDraft } from "./song-draft.svelte.js";

const published = { markdown: "# Song", sha: "1" };

describe("SongDraft", () => {
  beforeEach(() => localStorage.clear());

  it("keeps unsaved changes in the format earlier versions used", () => {
    new SongDraft("o/r/main/a.md", published).markdown = "# Changed";
    expect(JSON.parse(localStorage.getItem("unsaved/o/r/main/a.md")!)).toEqual({
      markdown: "# Changed",
      sha: "1",
    });
    expect(new SongDraft("o/r/main/a.md", published).markdown).toEqual(
      "# Changed",
    );
  });

  it("can be emptied", () => {
    const draft = new SongDraft("a", published);
    draft.markdown = "";
    expect(draft.markdown).toEqual("");
    expect(draft.changed).toBe(true);
  });

  it("is unchanged once the text is back to what's on GitHub", () => {
    const draft = new SongDraft("a", published);
    draft.markdown = "# Changed";
    draft.markdown = "# Song";
    expect(draft.changed).toBe(false);
  });

  it("is outdated when the song changed on GitHub since", () => {
    new SongDraft("a", published).markdown = "# Changed";
    const draft = new SongDraft("a", { markdown: "# Theirs", sha: "2" });
    expect(draft.outdated).toBe(true);
    draft.markdown = "# Changed again";
    expect(draft.outdated).toBe(true);
  });

  it("keeps what was typed while saving", () => {
    const draft = new SongDraft("a", published);
    draft.markdown = "# Saved and more";
    draft.markSaved({ markdown: "# Saved", sha: "2" });
    expect(draft.markdown).toEqual("# Saved and more");
    expect(draft.changed).toBe(true);
    expect(draft.outdated).toBe(false);
  });
});
