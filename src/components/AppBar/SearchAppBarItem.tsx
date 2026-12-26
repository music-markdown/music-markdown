import { Autocomplete, TextField } from "@mui/material";
import { useRef } from "react";
import { useHistory } from "react-router";
import { useTrees } from "../../context/GitHubApiProvider";
import { useRouteParams } from "../../lib/hooks";
import { useIsViewer, useKeyboardShortcuts } from "../../lib/shortcuts";

export default function SearchAppBarItem() {
  const { repo, branch } = useRouteParams();
  const history = useHistory();
  const { loading, files } = useTrees(repo, branch);
  const inputRef = useRef<HTMLInputElement>(null);

  useKeyboardShortcuts({ "/": () => inputRef.current?.focus() }, useIsViewer());

  return (
    <Autocomplete
      fullWidth
      disabled={loading}
      size="small"
      options={files || []}
      renderInput={(params) => (
        <TextField
          {...params}
          inputRef={inputRef}
          label={loading ? "Loading…" : "Jump to…"}
        />
      )}
      onChange={(event, value, reason) => {
        if (reason === "selectOption") {
          history.push(`/repos/${repo}/viewer/${branch}/${value}`);
        }
      }}
    />
  );
}
