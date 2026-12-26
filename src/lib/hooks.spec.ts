import { renderHook } from "@testing-library/react";
import { useDocumentTitle } from "./hooks";

describe("useDocumentTitle", () => {
  beforeEach(() => {
    document.title = "MusicMD";
  });

  it("sets the title and restores it on unmount", () => {
    const { rerender, unmount } = renderHook(
      ({ title }) => useDocumentTitle(title),
      { initialProps: { title: "Song A | MusicMD" } },
    );
    expect(document.title).toEqual("Song A | MusicMD");

    rerender({ title: "Song B | MusicMD" });
    expect(document.title).toEqual("Song B | MusicMD");

    unmount();
    expect(document.title).toEqual("MusicMD");
  });
});
