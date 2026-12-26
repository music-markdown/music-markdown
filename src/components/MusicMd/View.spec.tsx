import { fireEvent, render, screen } from "@testing-library/react";
import { Base64 } from "js-base64";
import {
  MemoryRouter,
  Route,
  BrowserRouter as Router,
  useLocation,
} from "react-router-dom";
import { vi } from "vitest";
import createFetchMock from "vitest-fetch-mock";
import { SongPrefsProvider } from "../../context/SongPrefsProvider";
import { mockMasterGetContentsResponse } from "../../lib/MockGithubResponses";
import { REPO_REGEX } from "../../lib/constants";
import View from "./View";

const fetch = createFetchMock(vi);
fetch.enableMocks();

function LocationDisplay() {
  const { pathname } = useLocation();
  return <div data-testid="location">{pathname}</div>;
}

function renderViewer() {
  fetch.mockResponse(
    JSON.stringify({ type: "file", content: Base64.encode("# Song\n") }),
  );
  render(
    <SongPrefsProvider>
      <MemoryRouter initialEntries={["/repos/o/r/viewer/b/folder/song.md"]}>
        <Route path={`${REPO_REGEX}/viewer/:branch/:path+`} component={View} />
        <LocationDisplay />
      </MemoryRouter>
    </SongPrefsProvider>,
  );
}

function songPrefs() {
  return JSON.parse(localStorage.getItem("songPrefs") || "{}")[
    "o/r/b/folder/song.md"
  ];
}

describe("View", () => {
  beforeEach(async () => {
    fetch.resetMocks();
    localStorage.clear();
  });

  it("renders without crashing", () => {
    fetch.mockResponse(JSON.stringify(mockMasterGetContentsResponse));
    render(
      <Router>
        <Route
          path={`${REPO_REGEX}/viewer/:branch/:path+`}
          exact
          component={View}
        />
      </Router>,
    );
  });

  it("transposes with [, ] and \\", () => {
    renderViewer();

    fireEvent.keyDown(document, { key: "]" });
    fireEvent.keyDown(document, { key: "]" });
    expect(songPrefs()).toEqual({ transpose: 2 });

    fireEvent.keyDown(document, { key: "[" });
    expect(songPrefs()).toEqual({ transpose: 1 });

    fireEvent.keyDown(document, { key: "\\" });
    expect(songPrefs()).toBeUndefined();
  });

  it("zooms with -, = and 0", () => {
    renderViewer();

    fireEvent.keyDown(document, { key: "=" });
    expect(songPrefs().zoom).toBeCloseTo(1.05);

    fireEvent.keyDown(document, { key: "-" });
    fireEvent.keyDown(document, { key: "-" });
    expect(songPrefs().zoom).toBeCloseTo(0.95);

    fireEvent.keyDown(document, { key: "0" });
    expect(songPrefs()).toBeUndefined();
  });

  it("sets the column count with 1 through 8", () => {
    renderViewer();

    fireEvent.keyDown(document, { key: "8" });
    expect(songPrefs()).toEqual({ columns: 8 });

    fireEvent.keyDown(document, { key: "1" });
    expect(songPrefs()).toBeUndefined();

    fireEvent.keyDown(document, { key: "9" });
    expect(songPrefs()).toBeUndefined();
  });

  it("opens the editor with e", () => {
    renderViewer();

    fireEvent.keyDown(document, { key: "e" });

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/repos/o/r/editor/b/folder/song.md",
    );
  });

  it("goes back to the song's folder with u", () => {
    renderViewer();

    fireEvent.keyDown(document, { key: "u" });

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/repos/o/r/browser/b/folder",
    );
  });
});
