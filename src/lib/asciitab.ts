import { isChord } from "markdown-it-music/lib/chord.js";

const FENCE = /^(:::|```)/;
const HEADING = /^#+ /;
const VOICE = /^[a-z]+\d+:(\s|$)/i;
const SECTION = /^\[([^[\]]+)\](?:\s+(.*))?$|^(.{1,30}):$/;
const TAB_STAFF = /\|.*--|--.*\|/;
const FEWEST_STRINGS = 3;

const WORDS = /\([^)]*\)|\||[^\s|]+/g;
// Looks like a chord, though markdown-it-music may not know it.
const CHORD_LIKE =
  /^[A-G][#b]?(maj|min|m|M|add|sus|aug|dim|no|omit|\d|[#b+°ø*-]|\/\d|\/[A-G]|\([^)]*\))*$/;
const PLAYING_MARK = /^(\([^)]*\)|\||%|\/|-+|\*+|x\d\d?|\d\d?x)$/i;

/** Converts a song in plain text, and leaves what's already Music Markdown alone. */
export default function asciiTabConvert(input: string): string {
  const output: string[] = [];
  let block: string[] = [];
  let inSong = false;
  let fenceEnd: string | undefined;

  function finishBlock() {
    if (!block.length) return;
    inSong ||= block.some(isChords);
    output.push(...convertBlock(block, inSong));
    block = [];
  }

  input.split(/\r?\n/).forEach((line, index) => {
    if (fenceEnd) {
      block.push(line);
      if (line.trimEnd() !== fenceEnd) return;
      output.push(block.join("\n"));
      block = [];
      fenceEnd = undefined;
      return;
    }
    const isFrontMatter = index === 0 && line === "---";
    const fence = isFrontMatter ? line : FENCE.exec(line)?.[1];
    const section = !VOICE.test(line) && SECTION.exec(line.trimEnd());
    if (fence) {
      finishBlock();
      block.push(line);
      fenceEnd = fence;
    } else if (section) {
      finishBlock();
      const [, bracketed, rest = "", title = bracketed] = section;
      output.push(`## ${isChords(rest) ? title : `${title} ${rest}`.trim()}`);
      if (isChords(rest)) block.push(rest);
      inSong = true;
    } else if (HEADING.test(line)) {
      finishBlock();
      output.push(line);
    } else if (line.trim()) {
      block.push(line.trimEnd());
    } else {
      finishBlock();
    }
  });
  if (fenceEnd) output.push(block.join("\n"));
  else finishBlock();

  return output.join("\n\n") + (/\n$/.test(input) ? "\n" : "");
}

function convertBlock(lines: string[], inSong: boolean): string[] {
  if (lines.some((line) => VOICE.test(line))) return [lines.join("\n")];
  if (lines.filter((line) => TAB_STAFF.test(line)).length >= FEWEST_STRINGS) {
    return [["```", ...lines, "```"].join("\n")];
  }
  if (!inSong) return [lines.join("\n")];

  const phrases: string[][] = [];
  for (const line of lines) {
    if (isChords(line)) {
      phrases.push([`c1: ${convertChords(line)}`]);
    } else {
      if (!phrases.length) phrases.push([]);
      const phrase = phrases.at(-1)!;
      const lyrics = phrase.filter((voice) => voice.startsWith("l")).length;
      phrase.push(`l${lyrics + 1}: ${line}`);
    }
  }
  return phrases.map((phrase) => phrase.join("\n"));
}

function isChords(line: string): boolean {
  const words = line.match(WORDS) ?? [];
  return (
    words.some(isChordLike) &&
    words.every((word) => isChordLike(word) || PLAYING_MARK.test(word))
  );
}

function isChordLike(word: string) {
  return isChord(word) || CHORD_LIKE.test(word);
}

/**
 * Puts whatever isn't a known chord in parentheses, as a song with an unknown
 * one can't be shown. Chords stay above their words where there's room.
 */
function convertChords(line: string): string {
  let output = "";
  for (const { 0: word, index } of line.matchAll(WORDS)) {
    output = output.padEnd(index);
    if (output && !output.endsWith(" ")) output += " ";
    output += isChord(word) || word === "|" ? word : annotate(word);
  }
  return output;
}

function annotate(word: string): string {
  const text = word.replace(/[()]/g, "");
  if (!word.startsWith("(") && isChord(text)) return text;
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `(${part})`)
    .join(" ");
}
