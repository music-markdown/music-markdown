import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route } from "react-router";
import { vi } from "vitest";
import createFetchMock from "vitest-fetch-mock";
import { GitHubApiProvider } from "../../context/GitHubApiProvider";
import { REPO_REGEX } from "../../lib/constants";
import SearchAppBarItem from "./SearchAppBarItem";

const fetch = createFetchMock(vi);
fetch.enableMocks();

describe("SearchAppBarItem", () => {
  beforeEach(async () => {
    fetch.resetMocks();
    localStorage.clear();
  });

  it("displays song1 and song2 in the options", async () => {
    fetch.mockResponse(
      JSON.stringify({ tree: [{ path: "song1.md" }, { path: "song2.md" }] }),
    );

    render(
      <GitHubApiProvider>
        <MemoryRouter initialEntries={["/repos/o/r/viewer/b"]}>
          <Route path={`${REPO_REGEX}/:mode/:branch/:path*`}>
            <SearchAppBarItem />
          </Route>
        </MemoryRouter>
      </GitHubApiProvider>,
    );

    await screen.findAllByText("Jump to…");
    fireEvent.change(screen.getByLabelText("Jump to…"), {
      target: { value: "song" },
    });

    expect(screen.getByText("song1.md")).toBeInTheDocument();
    expect(screen.getByText("song2.md")).toBeInTheDocument();
  });
  it("focuses the search box when / is pressed in the viewer", async () => {
    fetch.mockResponse(JSON.stringify({ tree: [{ path: "song1.md" }] }));

    render(
      <GitHubApiProvider>
        <MemoryRouter initialEntries={["/repos/o/r/viewer/b/song1.md"]}>
          <Route path={`${REPO_REGEX}/:mode/:branch/:path*`}>
            <SearchAppBarItem />
          </Route>
        </MemoryRouter>
      </GitHubApiProvider>,
    );

    const input = await screen.findByLabelText("Jump to…");
    fireEvent.keyDown(document, { key: "/" });

    expect(input).toHaveFocus();
  });
});
