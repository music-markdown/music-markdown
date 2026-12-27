import asciiTabConvert from "./asciitab.js";

describe("ASCII Tab Converter transforms", () => {
  test("two phrase verse", () => {
    const actual = asciiTabConvert(
      [
        "                   Am     G  F          G      Esus4  E",
        "All the leaves are brown        and the sky is gray",
        "F               C     E  Am       F        Esus4  E",
        "I've been for a walk         on a winter's day",
      ].join("\n"),
    );

    const expected = [
      "c1:                    Am     G  F          G      Esus4  E",
      "l1: All the leaves are brown        and the sky is gray",
      "",
      "c1: F               C     E  Am       F        Esus4  E",
      "l1: I've been for a walk         on a winter's day",
    ].join("\n");

    expect(actual).toEqual(expected);
  });

  test("single phrase verse with two voices", () => {
    const actual = asciiTabConvert(
      [
        "Am                    G       Am",
        "Tell her to make me a cambric shirt",
        "                    On the side of a hill in the deep forest green",
      ].join("\n"),
    );

    const expected = [
      "c1: Am                    G       Am",
      "l1: Tell her to make me a cambric shirt",
      "l2:                     On the side of a hill in the deep forest green",
    ].join("\n");

    expect(actual).toEqual(expected);
  });

  test("fenced section is untouched", () => {
    const expected = [
      ":::abc",
      "[header fake]",
      "header fake 2:",
      "some abc notation",
      ":::",
    ].join("\n");
    const actual = asciiTabConvert(expected);
    expect(actual).toEqual(expected);
  });

  test("headers ending with :", () => {
    const actual = asciiTabConvert("Verse 1:");
    expect(actual).toEqual("## Verse 1");
  });

  test("headers contained in []", () => {
    const actual = asciiTabConvert("[Verse 1]");
    expect(actual).toEqual("## Verse 1");
  });

  test("header following a verse", () => {
    const actual = asciiTabConvert(
      [
        "                   Am     G  F          G      Esus4  E",
        "All the leaves are brown        and the sky is gray",
        "",
        "Verse 2:",
      ].join("\n"),
    );

    const expected = [
      "c1:                    Am     G  F          G      Esus4  E",
      "l1: All the leaves are brown        and the sky is gray",
      "",
      "## Verse 2",
    ].join("\n");

    expect(actual).toEqual(expected);
  });

  const convert = (...lines: string[]) =>
    asciiTabConvert(lines.join("\n")).split("\n");

  test("chord lines with other marks, keeping chords above their words", () => {
    expect(convert("Em x2 | %  Asus2/4  |G", "Today is")).toEqual([
      "c1: Em (x2) | (%) (Asus2/4) | G",
      "l1: Today is",
    ]);
    expect(convert("C(add9)  G (repeat twice)")).toEqual([
      "c1: Cadd9    G (repeat) (twice)",
    ]);
  });

  test("lyrics that start like chords", () => {
    expect(convert("Am  G", "A bad day", "Add Em")).toEqual([
      "c1: Am  G",
      "l1: A bad day",
      "l2: Add Em",
    ]);
  });

  test("guitar tabs", () => {
    const tab = ["   G", "e|--3--|", "B|--3--|", "G|--0--|"];
    expect(convert("[Intro]", ...tab)).toEqual([
      "## Intro",
      "",
      "```",
      ...tab,
      "```",
    ]);
  });

  test("lyrics without chords, once the song has started", () => {
    expect(
      convert("Capo 2", "", "[Verse] (quiet)", "One", "Two", "", "Three"),
    ).toEqual([
      "Capo 2",
      "",
      "## Verse (quiet)",
      "",
      "l1: One",
      "l2: Two",
      "",
      "l1: Three",
    ]);
  });

  test("chords beside their heading", () => {
    expect(convert("[Intro] G  D")).toEqual(["## Intro", "", "c1: G  D"]);
  });

  test("a converted song into itself", () => {
    const song = [
      "---",
      "chords:",
      "  G: 320003",
      "---",
      "",
      "# Song",
      "",
      "## Verse",
      "",
      "c1: G (x2)",
      "l1: One",
      "l2:",
      "",
      "```",
      "e|--3--|",
      "```",
      "",
    ];
    expect(convert(...song)).toEqual(song);
  });
});
