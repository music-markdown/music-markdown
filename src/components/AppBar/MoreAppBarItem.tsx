import MoreVertIcon from "@mui/icons-material/MoreVert";
import { IconButton, Tooltip } from "@mui/material";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import { Box } from "@mui/system";
import { useRef, useState } from "react";
import { useIsViewer, useKeyboardShortcuts } from "../../lib/shortcuts";
import MoreMenu from "../MoreMenu";

export default function MoreAppBarItem() {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const open = Boolean(anchorEl);
  const isViewer = useIsViewer();

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleToggle = () => {
    setAnchorEl(open ? null : buttonRef.current);
  };

  useKeyboardShortcuts({ m: handleToggle }, isViewer);

  return (
    <Box>
      <ClickAwayListener onClickAway={handleClose}>
        <Box>
          <Tooltip title={isViewer ? "More (m)" : "More"}>
            <IconButton ref={buttonRef} onClick={handleToggle} size="large">
              <MoreVertIcon />
            </IconButton>
          </Tooltip>
          <MoreMenu open={open} close={handleClose} anchorEl={anchorEl} />
        </Box>
      </ClickAwayListener>
    </Box>
  );
}
