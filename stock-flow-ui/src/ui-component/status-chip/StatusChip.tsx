import { Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';

export function StatusChip({ active }: { active: boolean }) {
  return (
    <Chip
      size="small"
      label={active ? 'Active' : 'Inactive'}
      sx={(theme) => ({
        bgcolor: active ? alpha(theme.palette.success.main, 0.09) : theme.palette.action.hover,
        color: active ? theme.palette.success.dark : theme.palette.text.secondary,
        fontWeight: 650,
        '&::before': {
          content: '""',
          width: 6,
          height: 6,
          ml: 1,
          borderRadius: '50%',
          bgcolor: 'currentColor',
        },
        '& .MuiChip-label': { pl: 0.75 },
      })}
    />
  );
}
