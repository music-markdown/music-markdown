import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { GitHubApiProvider } from "../../context/GitHubApiProvider";
import { SnackbarProvider } from "../../context/SnackbarProvider";
import { SongPrefsProvider } from "../../context/SongPrefsProvider";
import { ThemeProvider } from "../../context/ThemeProvider";
import MoreAppBarItem from "./MoreAppBarItem";

describe("MoreAppBarItem", () => {
  it("shows menu when more button is clicked", () => {
    render(
      <GitHubApiProvider>
        <ThemeProvider>
          <MemoryRouter>
            <MoreAppBarItem />
          </MemoryRouter>
        </ThemeProvider>
      </GitHubApiProvider>,
    );

    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("Set GitHub Token")).toBeInTheDocument();
  });
  it("toggles the menu when m is pressed in the viewer", () => {
    render(
      <GitHubApiProvider>
        <ThemeProvider>
          <SnackbarProvider>
            <SongPrefsProvider>
              <MemoryRouter initialEntries={["/repos/o/r/viewer/b/song.md"]}>
                <MoreAppBarItem />
              </MemoryRouter>
            </SongPrefsProvider>
          </SnackbarProvider>
        </ThemeProvider>
      </GitHubApiProvider>,
    );

    fireEvent.keyDown(document, { key: "m" });
    expect(screen.getByText("Set GitHub Token")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "m" });
    expect(screen.queryByText("Set GitHub Token")).not.toBeInTheDocument();
  });

  it("ignores m outside the viewer", () => {
    render(
      <GitHubApiProvider>
        <ThemeProvider>
          <MemoryRouter>
            <MoreAppBarItem />
          </MemoryRouter>
        </ThemeProvider>
      </GitHubApiProvider>,
    );

    fireEvent.keyDown(document, { key: "m" });
    expect(screen.queryByText("Set GitHub Token")).not.toBeInTheDocument();
  });
});
