import { highlightSong, type Segment } from "./song-highlight.js";

/** Shows each segment as text, with its highlight in brackets after it. */
const show = (markdown: string) =>
  highlightSong(markdown).map((line) =>
    line
      .map(({ text, highlight }: Segment) =>
        highlight ? `${text}[${highlight}]` : text,
      )
      .join(""),
  );

describe("highlightSong", () => {
  it("checks the chords of chord lines", () => {
    expect(show("c1: G  Gmja7 | (riff) D/F# N.C.")).toEqual([
      "c1:[chord-marker] G[chord]  Gmja7[invalid-chord] |[annotation] (riff)[annotation] D/F#[chord] N.C.[chord]",
    ]);
  });

  it("marks lyric and other music lines", () => {
    expect(
      show("l1: When you're down\nt2: e|--0--\nNote: as rendered"),
    ).toEqual([
      "l1:[voice-marker] When you're down",
      "t2:[voice-marker] e|--0--",
      "Note:[voice-marker] as rendered",
    ]);
  });

  it("leaves other lines plain", () => {
    expect(show("# Song\n\nc1:G\n    c1: G\nSome prose")).toEqual([
      "# Song[heading]",
      "",
      "c1:G",
      "    c1: G",
      "Some prose",
    ]);
  });

  it("ignores the header and fenced blocks", () => {
    expect(
      show(
        [
          "---",
          "youTubeId: abc",
          "---",
          "```",
          "c1: G",
          "```",
          ":::abc",
          "X: 1",
          ":::",
          "c1: G",
        ].join("\n"),
      ),
    ).toEqual([
      "---[ignored]",
      "youTubeId: abc[ignored]",
      "---[ignored]",
      "```[ignored]",
      "c1: G[ignored]",
      "```[ignored]",
      ":::abc[ignored]",
      "X: 1[ignored]",
      ":::[ignored]",
      "c1:[chord-marker] G[chord]",
    ]);
  });

  it("gives back the text exactly", () => {
    const markdown =
      "---\na: b\n---\n# T\n\nc1:  G\t Hm  |\nl1:  la\t\n```\nx\n";
    const text = highlightSong(markdown)
      .map((line) => line.map(({ text }) => text).join(""))
      .join("\n");
    expect(text).toEqual(markdown);
  });
});
