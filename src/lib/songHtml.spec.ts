import MarkdownIt from "markdown-it";
import MarkdownItMusic from "markdown-it-music";
import { installTooltipHandlers, sanitizeSongHtml } from "./songHtml";

function sanitize(html: string) {
  const root = document.createElement("div");
  root.innerHTML = sanitizeSongHtml(html);
  return root;
}

function renderSong(source: string) {
  return sanitize(
    new MarkdownIt({ html: true }).use(MarkdownItMusic).render(source),
  );
}

describe("sanitizeSongHtml", () => {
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
    expect(renderSong(source).innerHTML).not.toContain("attack");
  });

  it("removes code from song source shown after a render error", () => {
    const root = sanitize('<pre><img src="x" onerror="attack()"></pre>');
    expect(root.innerHTML).not.toContain("attack");
  });

  it("keeps formatting that songs use", () => {
    const root = renderSong(
      '<span style="font-size:0.7em;">small</span><br><b>bold</b>',
    );
    expect(root.querySelector("span")).toHaveStyle({ fontSize: "0.7em" });
    expect(root.querySelector("br")).not.toBeNull();
    expect(root.querySelector("b")).toHaveTextContent("bold");
  });

  it.each([
    ["a plain chord", "c1: C\nl1: x"],
    ["N.C.", "c1: N.C.\nl1: x"],
    [
      "a chord the song defines",
      '---\nchords:\n  "C#5/G#": o4 b1,5,1 m6\n---\n\nc1: C#5/G#\nl1: x',
    ],
  ])("keeps the tooltip on %s", (_name, source) => {
    const root = renderSong(source);
    expect(root.querySelector(".chord")).toHaveAttribute("onmouseover");
    expect(root.querySelector(".chord")).toHaveAttribute("onmouseout");
    expect(root.querySelectorAll(".scroll[onclick]")).toHaveLength(2);
    expect(root.querySelector(".diagram svg")).not.toBeNull();
  });

  it("keeps the renderer's styles", () => {
    expect(renderSong("# Song").querySelectorAll("style")).toHaveLength(2);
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
