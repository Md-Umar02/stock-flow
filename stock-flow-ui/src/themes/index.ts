import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: { main: '#165c51' },
    background: { default: '#f5f7f6', paper: '#ffffff' },
    text: { primary: '#172923', secondary: '#4b5f57' },
  },
  typography: {
    fontFamily: 'system-ui, sans-serif',
    h1: { fontSize: '2rem', fontWeight: 650, lineHeight: 1.2 },
  },
  shape: { borderRadius: 10 },
});
