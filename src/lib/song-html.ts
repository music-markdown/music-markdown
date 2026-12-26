import createDOMPurify from "dompurify";
import MarkdownIt from "markdown-it";
import MarkdownItMusic, { type MusicMarkdownIt } from "markdown-it-music";
import { getHeader } from "markdown-it-music/header.js";

const purifier = createDOMPurify(window);

// Matches only the calls markdown-it-music writes for its chord tooltips, with
// nothing before or after them, so a song can't add code of its own.
const TOOLTIP_HANDLER =
  /^(?:(?:showTooltip|hideTooltip|cancelHideTooltip)\('[\w.#-]+'(?:, '[\w.#-]+')?\)|toggleSlide\('[\w.#-]+', -?1\);)$/;

purifier.addHook("uponSanitizeAttribute", (_element, attribute) => {
  if (
    ["onclick", "onmouseout", "onmouseover"].includes(attribute.attrName) &&
    TOOLTIP_HANDLER.test(attribute.attrValue)
  ) {
    attribute.forceKeepAttr = true;
  }
});

interface RenderOptions {
  transpose: number;
  dark: boolean;
  /** How wide sheet music may be, in pixels. */
  maxWidth: number;
}

/** Renders a song. One that can't be rendered is shown as its source, with the reason. */
export function renderSong(
  source: string,
  { transpose, dark, maxWidth }: RenderOptions,
): { html: string; error?: string } {
  const md = new MarkdownIt({ html: true }).use(
    MarkdownItMusic,
  ) as MusicMarkdownIt;
  md.setTranspose(transpose);
  md.setTheme(dark ? "dark" : "light");
  md.setMaxWidth(maxWidth);
  try {
    return { html: sanitize(md.render(source)) };
  } catch (error) {
    console.error(error);
    return {
      html: `<pre>${md.utils.escapeHtml(source)}</pre>`,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** The video a song's header gives, or undefined if there isn't one. */
export function getYouTubeId(source: string): string | undefined {
  const md = new MarkdownIt().use(MarkdownItMusic) as MusicMarkdownIt;
  try {
    md.parse(source, {});
  } catch {
    // The header is read before anything that can fail, which renderSong reports.
  }
  return md.meta?.youTubeId?.toString();
}

// Songs come from any GitHub repository, so their HTML can't be trusted.
function sanitize(html: string): string {
  return purifier.sanitize(html, {
    ADD_ATTR: ["highlight", "selectable"], // Set by abcjs.
    FORCE_BODY: true, // Keeps the renderer's leading <style> elements.
  });
}

// Defines the functions the tooltip handlers call. The script is taken from the
// renderer itself, never from rendered output, which can contain a song's own.
export function installTooltipHandlers() {
  const script = /<script>([\s\S]*?)<\/script>/.exec(getHeader());
  if (script) {
    window.eval(script[1]);
  }
}
