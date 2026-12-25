# StockFlow Tenant Theming Instructions

Use these instructions when implementing or changing tenant switching, tenant branding, MUI themes, or tenant-aware screens in StockFlow. Follow the repository's existing architecture and `AGENTS.md`; inspect the current implementation before editing. This document records the approved StockFlow direction and reusable lessons from the inspected company implementation. Do not copy company-specific code, labels, assets, routes, or business rules.

## Product direction

StockFlow is one application, one API and one shared database/schema for multiple companies. A MANAGER switches between companies using the header toggle. The active company determines both the tenant context for data and the visual theme throughout StockFlow. Switching must not require another login.

Company A and Company B use the same components, screens and routes. Tenant differences come from data and semantic theme tokens, not duplicated components or tenant-specific hardcoded styles.

## Company B visual direction

Use the supplied dashboard reference as inspiration for Company B:

- Light, airy dashboard with white cards and surfaces.
- Very pale lavender or cool neutral page background.
- Purple/lilac as the primary link and action accent.
- Selected navigation uses a pale lavender fill and purple text/icon.
- Subtle neutral borders and restrained shadows.
- Dark charcoal primary text and muted gray secondary text.
- Charts may use a coordinated set of purple/lavender shades.
- Keep contrast and focus indicators accessible; do not use a pale link color on white if it makes text difficult to read. “Light theme” means a light surface palette; interactive text accents must remain readable.

The image is visual inspiration, not a pixel-perfect specification. Extract and centralize actual tokens rather than scattering sampled hex values across components. Do not invent a Company A palette: use its approved reference or existing theme.

## Tenant concepts and state

Use explicit concepts such as `assignedTenants`, `activeTenantId`, and `activeTenant`.

- `assignedTenants` is populated from the authenticated user's authorized tenant response.
- `activeTenantId` is the currently selected, authorized tenant.
- The active tenant object is derived with a selector where practical; avoid storing duplicate sources of truth.
- Only MANAGER users who have active memberships can use the company switcher.
- Show only active tenants returned for the authenticated user. Do not hardcode tenant IDs or names.
- A manager with one authorized tenant uses it without needing a switcher. A manager with multiple authorized tenants sees the toggle.
- ADMIN and STAFF do not see the manager switcher under current StockFlow business rules.
- Never treat UI visibility or local storage as authorization.

### Separate data tenant context from theme resolution

A tenant selection affects data access and can also select visual branding, but these are different responsibilities:

1. **Data context** must be sent using the tenant-context mechanism verified in the backend contract (for example, an approved header, token claim or route mechanism). Never guess the mechanism.
2. **Authorization** is performed by the backend for every tenant-scoped operation. It verifies the authenticated user, active MANAGER role, active membership and active tenant.
3. **Theme resolution** maps a stable tenant theme key to a frontend theme. Do not use database-generated tenant IDs as theme identifiers when a stable key is available.

Do not add deployment-brand versus working-brand or route-dependent theme behavior to StockFlow unless a specific approved requirement needs it. StockFlow's current rule is that the active tenant drives the theme across the application.

## Theme architecture

Use the existing MUI theme setup. If the project has no theme architecture yet, use a small centralized structure that fits its conventions, for example:

```text
src/themes/
├── base-theme.ts
├── tenant-themes.ts
├── resolve-tenant-theme.ts
└── tenants/
    ├── company-a.ts
    └── company-b.ts
```

Adapt names and paths to the actual repository. Avoid parallel theme providers or duplicated theme factories.

- Define one common token vocabulary for every tenant.
- Build themes through a shared factory or common base, with tenant-specific semantic palette values.
- Resolve theme from a backend-provided stable theme key, if present. If no theme key exists, use an explicit frontend mapping based on verified tenant identifiers and report that limitation; do not invent schema fields.
- Use a safe default theme when a key is missing or unknown.
- Keep theme tokens in the theme layer, not in components, Redux reducers or API services.
- Components must consume semantic tokens through MUI theme, component variants or approved CSS variables.
- Avoid hardcoded brand hex colours in feature components.
- Do not store an entire MUI theme in Redux. Store the active tenant identity; derive the theme at the application boundary.
- Memoize theme construction based on the active tenant's stable theme key so ordinary renders do not recreate the theme unnecessarily.
- Use `ThemeProvider` at one application boundary and ensure typography, components, charts and CSS variables follow the active theme.
- Keep non-brand semantic states (error, warning, success, disabled) meaningful and accessible in all tenant themes.
- Logos and brand names may be tenant-specific assets if provided and authorized. Do not fabricate or copy company assets.

## Switch behavior and async safety

When a manager switches tenant:

1. Confirm the target is in the current authorized tenant list and active.
2. Change active tenant context and theme together from the UI's perspective.
3. Clear, reset or correctly partition tenant-scoped Redux data, caches, filters and pagination.
4. Cancel or ignore in-flight requests started under the previous tenant. A late Company A response must never overwrite Company B state.
5. Fetch the new tenant's data using the verified backend tenant-context contract.
6. Render loading and error states without showing stale data from the prior tenant.
7. On failure, offer a clear retry or return to a still-authorized tenant; do not silently show data labelled as the new tenant when the request failed.

Keep sensitive auth state separate from tenant-specific domain data. Logout and account changes must clear tenant selection and tenant-scoped caches.

### Persistence

Do not persist tenant choice unless the user experience and existing auth flow support it. If a last-selected tenant is persisted, it is only a preference: on startup validate it against the current user's authorized active tenants. If invalid, discard it and select a valid tenant according to an explicit product rule. Never let stale local storage grant access or produce data requests for unauthorized tenants.

## Route scope

StockFlow currently uses a global active-company theme. Do not decide theme by pathname substring checks. If a future requirement makes some routes use a different brand, define an explicit route policy with separate fields for theme source and switch visibility, and test every route family. Hiding a switch must never be treated as changing or clearing tenant authorization.

## Accessibility and responsive UI

- Make the company switcher keyboard accessible and provide an accessible label that identifies the active company.
- Do not communicate company selection by colour alone; show the company name or a clear selected state.
- Keep text, links, focus rings, selected navigation and disabled controls readable against each tenant surface.
- Verify the header and switcher at narrow widths and with long company names.
- Preserve focus appropriately if the switcher is a menu or dialog.

## Backend and data isolation

- Every tenant-owned database row and tenant-scoped query must be isolated by tenant ID in the backend.
- The frontend's selected tenant ID is untrusted input. Backend guards/services validate membership on every relevant request, including direct ID reads, writes, exports and reports.
- Do not assume a tenant switch endpoint is required. Follow the real backend contract; selection may be client state if each request is independently authorized.
- Never create separate APIs, tables or frontends for each company solely to support branding.

## Required inspection before implementation

Before changing tenant theming or switching, inspect:

- `AGENTS.md` and `docs/BUSINESS_RULES.md`.
- Existing Redux store, auth state, tenant state and typed hooks.
- Existing MUI ThemeProvider, palette factory, component overrides and CSS variables.
- Existing header, navigation, login response and tenant-access API contract.
- API client/interceptors and actual backend guards/controllers/DTOs.
- Any existing route-specific theme policy and relevant tests.

Trace a switch interaction from the header through state, API request and data refresh. Reuse current components and patterns. Do not duplicate a company repository's implementation without understanding its two tenant concepts and route rules.

## Acceptance checks

Verify all of the following:

1. ADMIN and STAFF do not see or use the manager company toggle.
2. A manager with one tenant is restricted to that authorized tenant.
3. A manager with multiple tenants can switch without logging in again.
4. Company B uses the light, readable lavender/purple direction above.
5. Switching changes all theme-aware links, actions, navigation selection, surfaces and charts consistently.
6. The active tenant and tenant-scoped API context agree.
7. Backend rejects unassigned and inactive tenant requests even if a client tampers with the tenant ID.
8. Switching clears or partitions old tenant data and stale requests cannot overwrite new tenant results.
9. Refresh, logout, account switch, unknown theme key and API failure behave safely.
10. The interface remains accessible and usable at narrow widths.
11. Relevant lint, type-check, build and tests run; report exact outcomes and anything not verified.

## Change reporting

At completion, report files changed, existing components and patterns reused, API contract assumptions, checks run, and remaining blockers. Do not claim tenant isolation is secure based only on a working toggle; backend enforcement must be verified separately.
