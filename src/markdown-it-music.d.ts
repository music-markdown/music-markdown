declare module "markdown-it-music" {
  import type MarkdownIt from "markdown-it";

  export interface MusicMarkdownIt extends MarkdownIt {
    /** The song's header, once it has been parsed. */
    meta?: { youTubeId?: string | number } | null;
    setTranspose(transpose: number): this;
    setTheme(theme: "light" | "dark"): this;
    setMaxWidth(maxWidth: number): this;
  }

  export default function markdownItMusic(md: MarkdownIt): void;
}

declare module "markdown-it-music/header.js" {
  export function getHeader(): string;
}

declare module "markdown-it-music/lib/chord.js" {
  export function isAnnotation(token: string): boolean;
  export function isChord(token: string): boolean;
}

declare module "markdown-it-music/parsers/verse.js" {
  /** The instrument, its number and the rest of a music line, if it is one. */
  export function isVoiceLine(
    line: string,
  ): [line: string, instrument: string, number: string, rest: string] | null;
}
