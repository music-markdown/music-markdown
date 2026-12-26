import createDOMPurify from "dompurify";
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

// Songs come from any GitHub repository, so their HTML can't be trusted.
export function sanitizeSongHtml(html: string): string {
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
