import MarkdownIt from "markdown-it";

export const APP_TITLE = "MusicMD";

const md = new MarkdownIt();

// Returns the text of the first level-1 heading in a markdown document, or
// undefined if there isn't one. Parsing with markdown-it (rather than a regex)
// ignores "#" lines inside code fences and handles "Title\n===" headings.
export function getSongTitle(source: string): string | undefined {
  const tokens = md.parse(source, {});
  const index = tokens.findIndex(
    (token) => token.type === "heading_open" && token.tag === "h1",
  );
  if (index === -1) {
    return undefined;
  }

  const text = (tokens[index + 1].children ?? [])
    .filter((child) => child.type === "text" || child.type === "code_inline")
    .map((child) => child.content)
    .join("")
    .trim();
  return text || undefined;
}

export function getPageTitle(songTitle?: string): string {
  return songTitle ? `${songTitle} | ${APP_TITLE}` : APP_TITLE;
}
