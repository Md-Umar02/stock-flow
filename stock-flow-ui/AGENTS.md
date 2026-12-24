# AGENTS.md

Use this guide when building or changing a React and TypeScript UI. Always write code similar to the closest existing project pattern. For an existing app, its dependencies, configuration, and working feature modules take precedence over the starter layout below.

## Before editing

1. Read the ticket and identify the user action, expected result, and failure behavior.
2. Check Git status and preserve existing work. Read the package scripts, TypeScript settings, and any instructions nearer the target files.
3. Find up to two comparable screens. Trace one interaction from its route through the view, state, and API service. Search by visible label, component import, and callback name.
4. Identify the files to change and the controls to reuse. Explain why a new shared component or dependency is necessary. If the user requested a plan first, wait for approval.

## Where code belongs

Create folders as a feature needs them. For a new app, this is a starting layout.

| Path | Responsibility |
| --- | --- |
| `src/views/<feature>/` | Routed screen, feature-only dialogs, columns, form sections, and constants |
| `src/ui-component/<control>/` | Reusable controls with a typed public interface |
| `src/layout/`, `src/routes/`, `src/menu-items/` | Application shell, route definitions, and navigation |
| `src/api/<domain>/` | Request construction and response handling |
| `src/store/slices/<domain>/` | Shared domain state, selectors, and asynchronous actions |
| `src/hooks/`, `src/contexts/` | Reused hook behavior and provider-backed state |
| `src/themes/`, `src/assets/` | Theme composition, design tokens, fonts, and images |
| `src/types/`, `src/utils/` | Types and functions shared across features |

For example, a reading-list feature can start with `views/reading-list/index.tsx`. Put its edit dialog beside that screen. If another feature later needs the same underlying dialog behavior, check the shared dialog first. Keep feature-specific labels, fields, and submission logic at the call site.

## State and API boundaries

Keep transient UI state such as an open dialog or unsaved field values in the view. If multiple screens consume the same domain data and the project uses Redux Toolkit, follow its slices, async thunks, selectors, and typed store hooks. A simple personal project can keep this flow local until shared state is useful.

Use the configured HTTP client and the domain's endpoint definitions. Read an existing caller to determine whether the service returns a response envelope or its data. Preserve that contract. Keep network requests out of JSX and render functions. If filters or pagination trigger requests, ensure an older response cannot replace newer results. Persist state only when the user experience calls for it, and scope saved table settings to a stable screen identifier.

## Component and styling standards

- Prefer an existing text field, select, multi-select, date picker, dialog, table, pager, loader, or notification before creating one. Verify its option shape and callback signature at a real call site.
- Use existing optional props for variations. When extending a shared component, preserve defaults and check existing callers.
- Use strict TypeScript. Type props, option IDs, callbacks, and service results. Narrow unknown errors before displaying them. Match the configured import aliases and use relative imports for neighboring feature files.
- Follow the repository formatter. Starter defaults are two spaces, single quotes, trailing commas, and a 100-column print width. Keep formatting changes within the requested diff.
- Use the active theme for spacing, typography, palette, and breakpoints. In MUI projects, follow adjacent components' use of `sx` and theme overrides. Give controls accessible labels, associate errors with fields, and verify keyboard focus when dialogs open and close.

## Forms and lists

For a form, trace initial values, validation, pending submission, failure, and success. Preserve user input after a failed save. Prevent repeat submissions while pending. Close or reset the form only after the operation succeeds, and use the existing notification pattern.

For a list, reuse its table family and pagination convention. Verify stable row IDs, page numbering, filter resets, and the intended export scope. Display loading, empty results, and request failure distinctly. For example, a failed fetch should offer recovery instead of telling the user the list is empty.

## Architecture changes and verification

When adding a screen, check the route, layout, navigation entry, and applicable access controls together. Keep credentials outside frontend code and build-time public configuration. Treat changes to global providers, persisted state, routing, or the HTTP client as separate decisions with explicit scope.

Run the project's configured read-only lint, type-check, and relevant test commands. Check the actual script before running a build that may overwrite local configuration. Exercise the changed interaction at desktop and narrow widths. Review the final diff for unrelated changes, duplicated controls, new dependencies, and regressions in existing callers. Report what changed, what was reused, which checks ran, and any remaining failures or unverified flows.
