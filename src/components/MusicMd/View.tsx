import styled from "@emotion/styled";
import LinearProgress from "@mui/material/LinearProgress";
import { useMemo } from "react";
import { useFileContent } from "../../context/GitHubApiProvider";
import {
  useColumns,
  useTranspose,
  useZoom,
} from "../../context/SongPrefsProvider";
import { useDocumentTitle, useRouteParams } from "../../lib/hooks";
import { getPageTitle, getSongTitle } from "../../lib/songTitle";
import Render from "./Render";

const DivRoot = styled("div")({
  flexGrow: 1,
  padding: 8,
});

export default function View() {
  const { repo, path, branch } = useRouteParams();
  const { loading, content } = useFileContent(repo, path, branch);
  const { columns } = useColumns();
  const { transpose } = useTranspose();
  const { zoom } = useZoom();
  const pageTitle = useMemo(
    () => getPageTitle(content ? getSongTitle(content) : undefined),
    [content],
  );
  useDocumentTitle(pageTitle);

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
