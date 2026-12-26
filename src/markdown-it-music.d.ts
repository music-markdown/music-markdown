declare module "markdown-it-music" {
  import type MarkdownIt from "markdown-it";

  export interface MusicMarkdownIt extends MarkdownIt {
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
  export function isChord(token: string): boolean;
}
