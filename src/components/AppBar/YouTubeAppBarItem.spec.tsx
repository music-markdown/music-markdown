import { ThemeProvider } from "@emotion/react";
import { createTheme } from "@mui/material/styles";
import { fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter } from "react-router";
import {
  YouTubeIdProvider,
  useYouTubeId,
} from "../../context/YouTubeIdProvider";
import YouTubeAppBarItem from "./YouTubeAppBarItem";

function YouTubeIdSetter() {
  const { setYouTubeId } = useYouTubeId();
  useEffect(() => setYouTubeId("abcd"));
  return null;
}

function renderItem({
  withYouTubeId = true,
  url = "/repos/o/r/viewer/b/song.md",
} = {}) {
  render(
    <YouTubeIdProvider>
      <ThemeProvider theme={createTheme()}>
        <MemoryRouter initialEntries={[url]}>
          {withYouTubeId && <YouTubeIdSetter />}
          <YouTubeAppBarItem />
        </MemoryRouter>
      </ThemeProvider>
    </YouTubeIdProvider>,
  );
}

describe("YouTubeAppBarItem", () => {
  it("renders YouTube button when youTubeId is present", () => {
    renderItem();
    const youTubeButton = screen.queryByRole("button");
    expect(youTubeButton).toBeInTheDocument();
  });

  it("doest not render YouTube button when youTubeId is not present", () => {
    renderItem({ withYouTubeId: false });
    const youTubeButton = screen.queryByRole("button");
    expect(youTubeButton).not.toBeInTheDocument();
  });

  it("renders YouTube iframe when YouTube button clicked", () => {
    renderItem();
    expect(screen.queryByTitle("YouTube")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByTitle("YouTube")).toBeInTheDocument();
  });

  it("toggles the YouTube player when y is pressed in the viewer", () => {
    renderItem();
    fireEvent.keyDown(document, { key: "y" });
    expect(screen.getByTitle("YouTube")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "y" });
    expect(screen.queryByTitle("YouTube")).not.toBeInTheDocument();
  });

  it("ignores y in the editor", () => {
    renderItem({ url: "/repos/o/r/editor/b/song.md" });
    fireEvent.keyDown(document, { key: "y" });
    expect(screen.queryByTitle("YouTube")).not.toBeInTheDocument();
  });
});
