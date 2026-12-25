import { alpha, createTheme } from '@mui/material/styles';
import type { PaletteOptions, ThemeOptions } from '@mui/material/styles';

interface DashboardPalette {
  accentSurface: string;
  accentBorder: string;
  chromeSurface: string;
  tableHeader: string;
  surfaceShadow: string;
}

declare module '@mui/material/styles' {
  interface Palette {
    dashboard: DashboardPalette;
  }

  interface PaletteOptions {
    dashboard?: DashboardPalette;
  }
}

const sharedOptions = {
  typography: {
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontSize: '2rem', fontWeight: 720, letterSpacing: '-0.04em', lineHeight: 1.2 },
    h6: { fontWeight: 700, letterSpacing: '-0.025em' },
    body2: { lineHeight: 1.55 },
    button: { textTransform: 'none', fontWeight: 650 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButtonBase: {
      styleOverrides: {
        root: ({ theme }) => ({
          '&.Mui-focusVisible': {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
        }),
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 36, borderRadius: 9 },
        outlinedPrimary: ({ theme }) => ({
          borderColor: theme.palette.divider,
          backgroundColor: theme.palette.background.paper,
          '&:hover': {
            borderColor: theme.palette.dashboard.accentBorder,
            backgroundColor: theme.palette.dashboard.accentSurface,
          },
        }),
      },
    },
    MuiLink: {
      styleOverrides: {
        root: ({ theme }) => ({
          textUnderlineOffset: '0.2em',
          '&:focus-visible': {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: 2,
          },
        }),
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 9,
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: theme.palette.dashboard.accentSurface,
            color: theme.palette.primary.dark,
          },
        }),
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({ backgroundColor: theme.palette.background.paper }),
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: ({ theme }) => ({
          '&.MuiTableRow-hover:hover': {
            backgroundColor: alpha(theme.palette.primary.main, 0.045),
          },
        }),
      },
    },
  },
} satisfies ThemeOptions;

function createDashboardTheme(palette: PaletteOptions) {
  return createTheme({ ...sharedOptions, palette });
}

const companyATheme = createDashboardTheme({
  primary: { main: '#5f46d5', dark: '#4732ab', light: '#8c79ed', contrastText: '#ffffff' },
  background: { default: '#f7f7fa', paper: '#ffffff' },
  text: { primary: '#1d1c26', secondary: '#595968' },
  divider: '#e7e6ee',
  dashboard: {
    accentSurface: '#efebff',
    accentBorder: '#cbc1f4',
    chromeSurface: '#ffffff',
    tableHeader: '#f8f8fb',
    surfaceShadow: '0 2px 4px #211d3508, 0 10px 26px -18px #211d3530',
  },
});

const companyBTheme = createDashboardTheme({
  primary: { main: '#aa365e', dark: '#802341', light: '#dd7798', contrastText: '#ffffff' },
  background: { default: '#fdf0f4', paper: '#ffffff' },
  text: { primary: '#282028', secondary: '#68545d' },
  divider: '#efdae3',
  dashboard: {
    accentSurface: '#fbe9f0',
    accentBorder: '#e8b2c5',
    chromeSurface: '#fffbfc',
    tableHeader: '#fdf5f8',
    surfaceShadow: '0 2px 4px #66233c0b, 0 10px 26px -18px #66233c39',
  },
});

const tenantThemes = new Map([
  ['company-a', companyATheme],
  ['company-b', companyBTheme],
]);

export function resolveTenantTheme(themeKey?: string) {
  return tenantThemes.get(themeKey ?? '') ?? companyATheme;
}
