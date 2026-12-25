import { Box, Paper, Typography } from '@mui/material';

export function SummaryCards({ items }: { items: readonly { label: string; count: number }[] }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
        gap: { xs: 1, sm: 2 },
      }}
    >
      {items.map(({ label, count }) => (
        <Paper
          key={label}
          variant="outlined"
          sx={{
            display: 'flex',
            flexDirection: { xs: 'row', sm: 'column' },
            alignItems: { xs: 'center', sm: 'flex-start' },
            justifyContent: 'space-between',
            gap: 1,
            px: { xs: 1.75, sm: 2.5 },
            py: { xs: 1.25, sm: 2 },
            borderBlockStart: '2px solid',
            borderBlockStartColor: 'dashboard.accentBorder',
            boxShadow: (theme) => theme.palette.dashboard.surfaceShadow,
          }}
        >
          <Typography component="dt" variant="body2" color="text.secondary" fontWeight={650}>
            {label}
          </Typography>
          <Typography
            component="dd"
            variant="h6"
            sx={{ m: 0, fontSize: '1.625rem', fontVariantNumeric: 'tabular-nums' }}
          >
            {count}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}
