import { isAnnotation, isChord } from "markdown-it-music/lib/chord.js";
import { isVoiceLine } from "markdown-it-music/parsers/verse.js";

export type Highlight =
  | "heading"
  | "chord-marker"
  | "chord"
  | "annotation"
  | "invalid-chord"
  | "voice-marker"
  | "ignored";

/** Part of a line, with how to highlight it, if at all. */
export interface Segment {
  text: string;
  highlight?: Highlight;
}

const HEADING = /^ {0,3}#{1,6}(?:\s|$)/;
const FENCE = /^ {0,3}(`{3,}|~{3,}|:{3,})/;

/**
 * Splits a song's Markdown into lines of segments, highlighted as the song is
 * rendered: music lines are found and chords are checked by markdown-it-music
 * itself, and the header and fenced blocks are left alone, as it leaves them.
 * Joining the segments gives back each line's text exactly.
 */
export function highlightSong(markdown: string): Segment[][] {
  const lines = markdown.split("\n");
  const highlighted: Segment[][] = [];
  let i = 0;

  if (lines[0] === "---") {
    const end = lines.indexOf("---", 1);
    const last = end === -1 ? lines.length - 1 : end;
    for (; i <= last; i++) highlighted.push(ignored(lines[i]));
  }

  for (; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(FENCE)?.[1];
    if (fence) {
      const close = new RegExp(`^ {0,3}${fence[0]}{${fence.length},}\\s*$`);
      highlighted.push(ignored(line));
      for (i++; i < lines.length; i++) {
        highlighted.push(ignored(lines[i]));
        if (close.test(lines[i])) break;
      }
    } else {
      highlighted.push(highlightLine(line));
    }
  }
  return highlighted;
}

function ignored(text: string): Segment[] {
  return text ? [{ text, highlight: "ignored" }] : [];
}

function highlightLine(line: string): Segment[] {
  if (HEADING.test(line)) return [{ text: line, highlight: "heading" }];

  const voice = isVoiceLine(line);
  if (!voice) return line ? [{ text: line }] : [];

  const [, instrument, number] = voice;
  const marker = `${instrument}${number}:`;
  const rest = line.slice(marker.length);
  if (instrument !== "c") {
    return [{ text: marker, highlight: "voice-marker" }, ...plain(rest)];
  }
  return [
    { text: marker, highlight: "chord-marker" },
    ...rest
      .split(/(\s+)/)
      .filter(Boolean)
      .map((text): Segment => {
        if (/^\s/.test(text)) return { text };
        if (isChord(text)) return { text, highlight: "chord" };
        if (isAnnotation(text)) return { text, highlight: "annotation" };
        return { text, highlight: "invalid-chord" };
      }),
  ];
}

function plain(text: string): Segment[] {
  return text ? [{ text }] : [];
}
