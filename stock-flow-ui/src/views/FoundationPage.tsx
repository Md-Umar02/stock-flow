import { Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface FoundationPageProps {
  title: string;
  children?: ReactNode;
}

export function FoundationPage({ title, children }: FoundationPageProps) {
  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 3, sm: 4 }, boxShadow: (theme) => theme.palette.dashboard.surfaceShadow }}
    >
      <Stack spacing={2}>
        <Typography variant="h1">{title}</Typography>
        {children}
      </Stack>
    </Paper>
  );
}
