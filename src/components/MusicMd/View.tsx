import styled from "@emotion/styled";
import LinearProgress from "@mui/material/LinearProgress";
import { useMemo } from "react";
import { useHistory } from "react-router-dom";
import { useFileContent } from "../../context/GitHubApiProvider";
import {
  useColumns,
  useTranspose,
  useZoom,
} from "../../context/SongPrefsProvider";
import { MAX_COLUMNS } from "../../lib/constants";
import { useDocumentTitle, useRouteParams } from "../../lib/hooks";
import { ShortcutBindings, useKeyboardShortcuts } from "../../lib/shortcuts";
import { getPageTitle, getSongTitle } from "../../lib/songTitle";
import Render from "./Render";

const DivRoot = styled("div")({
  flexGrow: 1,
  padding: 8,
});

// Same limits and step as the zoom buttons in the More menu.
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.05;

export default function View() {
  const history = useHistory();
  const { repo, path, branch } = useRouteParams();
  const { loading, content } = useFileContent(repo, path, branch);
  const { columns, setColumns } = useColumns();
  const { transpose, setTranspose } = useTranspose();
  const { zoom, setZoom } = useZoom();

  const pageTitle = useMemo(
    () => getPageTitle(content ? getSongTitle(content) : undefined),
    [content],
  );
  useDocumentTitle(pageTitle);

  const columnBindings: ShortcutBindings = {};
  for (let count = 1; count <= MAX_COLUMNS; count++) {
    columnBindings[`${count}`] = () => setColumns(count);
  }

  useKeyboardShortcuts({
    "[": () => setTranspose(transpose - 1),
    "]": () => setTranspose(transpose + 1),
    "\\": () => setTranspose(0),
    "-": () => setZoom(Math.max(MIN_ZOOM, zoom - ZOOM_STEP)),
    "=": () => setZoom(Math.min(MAX_ZOOM, zoom + ZOOM_STEP)),
    "0": () => setZoom(1),
    ...columnBindings,
    e: () => history.push(`/repos/${repo}/editor/${branch}/${path}`),
    u: () => {
      const folder = path.split("/").slice(0, -1).join("/");
      history.push(`/repos/${repo}/browser/${branch}/${folder}`);
    },
  });

  if (loading) {
    return <LinearProgress />;
  }

  return (
    <DivRoot>
      <Render
        source={content}
        columns={columns}
        transpose={transpose}
        zoom={zoom}
      />
    </DivRoot>
  );
}
