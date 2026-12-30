import { lastTurn, pagesShown, pageStarts } from "./page-turns.js";

it("moves one half on at a time, up to a whole sheet", () => {
  const turns = Array.from({ length: lastTurn(5) + 1 }, (_, turn) => turn);
  expect(turns.map(pagesShown)).toEqual([
    [0, 1],
    [2, 1],
    [2, 3],
    [4, 3],
    [4, 5],
  ]);
});

it("stops at the last whole sheet", () => {
  expect(lastTurn(3)).toBe(2);
  expect(lastTurn(4)).toBe(2);
});

it("has nothing to turn in a song that fits on one screen", () => {
  expect(lastTurn(1)).toBe(0);
  expect(lastTurn(2)).toBe(0);
});

// Each letter is a block 10 high: a heading, a verse's first line or another line.
function starts(song: string, height: number) {
  const blocks = [...song].map((kind, index) => ({
    top: index * 10,
    bottom: index * 10 + 10,
    isHeading: kind === "h",
    isStart: kind !== "l",
  }));
  return pageStarts(blocks, height);
}

it("breaks pages between verses", () => {
  expect(starts("hvllhvll", 60)).toEqual([0, 4]);
});

it("breaks a verse that would leave a page mostly empty", () => {
  expect(starts("hvlllllll", 50)).toEqual([0, 5]);
  expect(starts("vhvllllll", 50)).toEqual([0, 5]);
});

it("keeps a heading with its verse", () => {
  expect(starts("vllhvll", 40)).toEqual([0, 3]);
  expect(starts("vllhhvll", 50)).toEqual([0, 3]);
});
