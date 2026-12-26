import {
  getYouTubeId,
  installTooltipHandlers,
  renderSong,
} from "./song-html.js";

function render(source: string) {
  const { html, error } = renderSong(source, {
    transpose: 0,
    dark: false,
    maxWidth: 600,
  });
  const root = document.createElement("div");
  root.innerHTML = html;
  return { root, error };
}

describe("renderSong", () => {
  beforeAll(() => {
    // jsdom has no layout, which the chord diagrams measure.
    Object.assign(SVGElement.prototype, {
      getBBox: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    });
  });

  it.each([
    ["script", "<script>attack()</script>"],
    ["event handler", '<img src="x" onerror="attack()">'],
    ["javascript link", '<a href="javascript:attack()">x</a>'],
    ["iframe", '<iframe srcdoc="<script>attack()</script>"></iframe>'],
    ["lyric", "c1: C\nl1: <svg/onload=attack`1`>"],
    ["chord annotation", "c1: (<svg/onload=attack`1`>)\nl1: x"],
    [
      "code after a tooltip call",
      `<b onclick="toggleSlide('a', 1);attack()">x</b>`,
    ],
    [
      "code inside a tooltip call",
      `<b onmouseover="showTooltip('a', attack())">x</b>`,
    ],
  ])("removes code from a song: %s", (_name, source) => {
    expect(render(source).root.innerHTML).not.toContain("attack");
  });

  it("shows a song that can't be rendered as its source, with the reason", () => {
    const source = "c1: nonsense\nl1: <img src=x onerror=attack()>";
    const { root, error } = render(source);
    expect(error).toContain("nonsense");
    expect(root.children).toHaveLength(1);
    expect(root.querySelector("pre")?.textContent).toEqual(source);
    expect(root.querySelector("img")).toBeNull();
  });

  it("keeps formatting that songs use", () => {
    const { root } = render(
      '<span style="font-size:0.7em;">small</span><br><b>bold</b>',
    );
    expect(root.querySelector("span")?.style.fontSize).toEqual("0.7em");
    expect(root.querySelector("br")).not.toBeNull();
    expect(root.querySelector("b")?.textContent).toEqual("bold");
  });

  it.each([
    ["a plain chord", "c1: C\nl1: x"],
    ["N.C.", "c1: N.C.\nl1: x"],
    [
      "a chord the song defines",
      '---\nchords:\n  "C#5/G#": o4 b1,5,1 m6\n---\n\nc1: C#5/G#\nl1: x',
    ],
  ])("keeps the tooltip on %s", (_name, source) => {
    const { root } = render(source);
    expect(root.querySelector(".chord[onmouseover]")).not.toBeNull();
    expect(root.querySelector(".chord[onmouseout]")).not.toBeNull();
    expect(root.querySelectorAll(".scroll[onclick]")).toHaveLength(2);
    expect(root.querySelector(".diagram svg")).not.toBeNull();
  });

  it("keeps the renderer's styles", () => {
    expect(render("# Song").root.querySelectorAll("style")).toHaveLength(2);
  });
});

describe("getYouTubeId", () => {
  it.each([
    ["1ClCpfeIELw", "c1: C\nl1: x"],
    ["12345678901", "c1: C\nl1: x"],
    ["1ClCpfeIELw", "c1: nonsense\nl1: x"],
  ])("finds %s above %j", (id, song) => {
    expect(getYouTubeId(`---\nyouTubeId: ${id}\n---\n\n${song}`)).toEqual(id);
  });

  it.each(["# Song", "---\n---\n\n# Song"])("finds none in %j", (source) => {
    expect(getYouTubeId(source)).toBeUndefined();
  });
});

describe("installTooltipHandlers", () => {
  it("defines the functions the tooltips call", () => {
    installTooltipHandlers();
    for (const name of [
      "showTooltip",
      "hideTooltip",
      "cancelHideTooltip",
      "toggleSlide",
    ]) {
      expect(window).toHaveProperty(name, expect.any(Function));
    }
  });
});
