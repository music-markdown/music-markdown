import { Typography } from "@mui/material";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { Box } from "@mui/system";
import { useColumns } from "../../context/SongPrefsProvider";
import { MAX_COLUMNS } from "../../lib/constants";

export default function ColumnCountMenuItem() {
  const { columns, setColumns } = useColumns();

  return (
    <Box>
      <Typography variant="subtitle1">Columns</Typography>
      <ToggleButtonGroup
        fullWidth
        value={columns}
        exclusive
        onChange={(_, newColumns) => setColumns(newColumns)}
      >
        {Array.from({ length: MAX_COLUMNS }, (_, i) => i + 1).map(
          (columnCount) => (
            <ToggleButton value={columnCount} key={columnCount}>
              {columnCount}
            </ToggleButton>
          ),
        )}
      </ToggleButtonGroup>
    </Box>
  );
}
