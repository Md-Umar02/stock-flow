import { Box, ButtonBase, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useAppDispatch, useAppSelector } from '../store';
import { selectActiveTenant, selectTenant } from '../store/slices/tenants/tenantsSlice';

export function CompanySwitcher() {
  const dispatch = useAppDispatch();
  const { assignedTenants, activeTenantId } = useAppSelector((state) => state.tenants);
  const activeTenant = useAppSelector(selectActiveTenant);

  if (assignedTenants.length < 2) {
    return activeTenant ? (
      <Typography
        variant="body2"
        sx={{
          overflowWrap: 'anywhere',
          px: 1.25,
          py: 0.75,
          borderRadius: 2,
          bgcolor: 'dashboard.accentSurface',
          color: 'primary.dark',
          fontWeight: 650,
        }}
      >
        {activeTenant.name}
      </Typography>
    ) : null;
  }

  if (assignedTenants.length === 2) {
    const [left, right] = assignedTenants;
    const leftSelected = activeTenantId === left.id;
    const nextTenant = leftSelected ? right : left;
    const [leftLabel, rightLabel] = assignedTenants.map(({ id, name }) => (
      <ButtonBase
        key={id}
        type="button"
        aria-pressed={activeTenantId === id}
        onClick={() => dispatch(selectTenant(id))}
        sx={{
          justifySelf: id === left.id ? 'end' : 'start',
          minWidth: 0,
          minHeight: 36,
          px: 0.5,
          borderRadius: 1,
          typography: 'body2',
          fontWeight: activeTenantId === id ? 700 : 500,
          color: activeTenantId === id ? 'primary.dark' : 'text.secondary',
          overflowWrap: 'anywhere',
        }}
      >
        {name}
      </ButtonBase>
    ));

    return (
      <Box
        role="group"
        aria-label={activeTenant ? `Company: ${activeTenant.name}` : 'Select a company'}
        sx={{
          display: 'inline-grid',
          gridTemplateColumns: 'minmax(0, auto) 44px minmax(0, auto)',
          alignItems: 'center',
          gap: 0.75,
          maxWidth: '100%',
        }}
      >
        {leftLabel}
        <ButtonBase
          type="button"
          aria-label={`${activeTenant ? 'Switch to' : 'Select'} ${nextTenant.name}`}
          onClick={() => dispatch(selectTenant(nextTenant.id))}
          sx={{ minHeight: 36, borderRadius: 2 }}
        >
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              position: 'relative',
              display: 'block',
              width: 44,
              height: 18,
              borderRadius: '999px',
              bgcolor: activeTenant ? 'dashboard.accentBorder' : 'divider',
            }}
          >
            <Box
              component="span"
              sx={{
                position: 'absolute',
                top: -2,
                insetInlineStart: activeTenant ? (leftSelected ? 0 : 22) : 11,
                width: 22,
                height: 22,
                borderRadius: '50%',
                bgcolor: activeTenant ? 'primary.main' : 'text.secondary',
                transition: 'inset-inline-start 150ms ease',
                '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
              }}
            />
          </Box>
        </ButtonBase>
        {rightLabel}
      </Box>
    );
  }

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      color="primary"
      value={activeTenantId}
      aria-label={activeTenant ? `Company: ${activeTenant.name}` : 'Select a company'}
      onChange={(_, tenantId: number | null) => {
        if (tenantId !== null) dispatch(selectTenant(tenantId));
      }}
      sx={{
        flexWrap: 'wrap',
        maxWidth: '100%',
        gap: 0.5,
        p: 0.5,
        bgcolor: 'dashboard.tableHeader',
        border: 1,
        borderColor: 'divider',
        borderRadius: '10px',
        '&& .MuiToggleButtonGroup-grouped': { m: 0, border: 0, borderRadius: '7px' },
      }}
    >
      {assignedTenants.map(({ id, name }) => (
        <ToggleButton
          key={id}
          value={id}
          sx={{
            overflowWrap: 'anywhere',
            minWidth: 0,
            minHeight: 32,
            px: 1.25,
            textTransform: 'none',
            color: 'text.secondary',
            '&.Mui-selected, &.Mui-selected:hover': {
              bgcolor: 'dashboard.accentSurface',
              color: 'primary.dark',
              fontWeight: 700,
            },
          }}
        >
          {name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
