import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from "@mui/material";
import { Fragment } from "react";
import { Shortcut, VIEWER_SHORTCUTS } from "../../lib/shortcuts";

function Keys({ keys }: Pick<Shortcut, "keys">) {
  // Two keys mean a range, e.g. 1–8.
  return (
    <>
      {keys.map((key, index) => (
        <Fragment key={key}>
          {index > 0 && " – "}
          <kbd>{key}</kbd>
        </Fragment>
      ))}
    </>
  );
}

interface KeyboardShortcutsDialogProps {
  open: boolean;
  close: () => void;
}

export default function KeyboardShortcutsDialog({
  open,
  close,
}: KeyboardShortcutsDialogProps) {
  return (
    <Dialog open={open} onClose={close}>
      <DialogTitle>Keyboard Shortcuts</DialogTitle>
      <DialogContent>
        {VIEWER_SHORTCUTS.map((group) => (
          <Fragment key={group.name}>
            <Typography variant="subtitle1" sx={{ mt: 1 }}>
              {group.name}
            </Typography>
            <Table size="small">
              <TableBody>
                {group.shortcuts.map((shortcut) => (
                  <TableRow key={shortcut.description}>
                    <TableCell sx={{ width: "6em" }}>
                      <Keys keys={shortcut.keys} />
                    </TableCell>
                    <TableCell>{shortcut.description}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Fragment>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
