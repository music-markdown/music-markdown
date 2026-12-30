const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];

/** Which way a key, or the pedal that types it, turns the page, if it does. */
export function turnOfKey(key: string): 1 | -1 | undefined {
  if (FORWARD_KEYS.includes(key)) return 1;
  if (BACK_KEYS.includes(key)) return -1;
  return undefined;
}

/** Whether one half has moved on to the next sheet and the other hasn't yet. */
export function isHalfTurned(turn: number): boolean {
  return turn % 2 === 1;
}

/** How many times the screen is filled by pages, two at a time. */
export function sheetCount(pageCount: number): number {
  return Math.ceil(pageCount / 2);
}

/** The turn that shows the last sheet whole, even if its second half is blank. */
export function lastTurn(pageCount: number): number {
  return 2 * (sheetCount(pageCount) - 1);
}

/**
 * Pages on screen after `turn` page turns, first half then second. The halves
 * take turns moving on, so the one being read stays put while the other shows
 * what comes next.
 */
export function pagesShown(turn: number): [number, number] {
  return [turn + (turn % 2), turn + 1 - (turn % 2)];
}

/** Part of a song that stays in one piece, such as a line with its chords. */
export interface Block {
  top: number;
  bottom: number;
  isHeading: boolean;
  /** Whether a verse, or anything else that reads as a whole, starts here. */
  isStart: boolean;
}

/**
 * The blocks that pages of the given height start with. Pages break between
 * verses unless that leaves one less than half full, and never between a
 * heading and what it heads.
 */
export function pageStarts(blocks: Block[], height: number): number[] {
  const starts = [0];
  for (;;) {
    const start = starts.at(-1)!;
    const { top } = blocks[start] ?? { top: 0 };
    const overflow = blocks.findIndex(
      ({ bottom }, index) => index > start && bottom - top > height,
    );
    if (overflow === -1) return starts;

    const breaks = Array.from(
      { length: overflow - start },
      (_, index) => overflow - index,
    ).filter((index) => !blocks[index - 1].isHeading);
    const betweenVerses = breaks.find(
      (index) =>
        blocks[index].isStart && blocks[index - 1].bottom - top >= height / 2,
    );
    starts.push(betweenVerses ?? breaks[0] ?? overflow);
  }
}
