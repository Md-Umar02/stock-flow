# Backend Agent Guidelines

These rules apply to changes and reviews in this repository. Follow the existing implementation when a general rule below conflicts with an established contract; call out material inconsistencies before changing that contract.

## Repository patterns

- Use NestJS modules under `src/modules/<feature>/`; keep controllers thin and put business behavior in services. Reuse the closest completed module, especially Hub Locations and User Management.
- Keep DTOs and module-specific constants beside their module. Use the existing `CommonResponseDTO` shape (`status`, `message`, optional `data`) and response conventions.
- Use `PrismaService`, the configured `ApiLogger`, `COMMON_ROLES` and `Roles.titleKey` authorization patterns. Do not duplicate shared helpers or introduce dependencies without need.
- Preserve existing endpoint paths and response contracts unless the requested change explicitly requires a migration. Do not refactor unrelated code.

## TypeScript, names and validation

- Use meaningful PascalCase types/classes and camelCase methods/variables. Constants use `UPPER_SNAKE_CASE`; booleans use `is`, `has`, `can` or `should` prefixes.
- Avoid `any` in new code. Use explicit types and return types for controller, service and helper methods; use `unknown` for caught errors and narrow it before access.
- Keep functions focused, prefer early returns, and remove unused code. Avoid unnecessary abstractions, assertions and deeply nested logic.
- Validate requests with `class-validator`, transform with `class-transformer` where needed, and document DTOs with Swagger decorators. Enforce lengths, ranges, enums, identifiers and normalized input on the server. Derive audit actors from the authenticated user.
- Keep business messages, reusable limits and logger messages in module constants when they are repeated or represent business behavior. Do not extract every ordinary literal. Never hardcode secrets or credentials.

## Errors, logging and responses

- For expected business or database failures in service methods, return `CommonResponseDTO` with `status: false` and a meaningful message from module constants. Do not throw Nest exceptions from services for these failures.
- Controllers should return the service response unchanged. Do not create a different error envelope or expose raw database errors, stack traces, credentials or tokens to clients.
- Catch service failures and log through the existing logger. Logger messages belong in module constants; include safe error context/stack when supported. Do not add redundant catches to pure helpers or controllers.
- Do not modify framework-level authentication guards, validation pipes or exception filters to remove their framework exception behavior.
- Never return normally from inside a transaction after a partial failure. Let the transaction roll back, then log and return the failure response outside its boundary.

## Prisma and database changes

- Follow the existing Prisma models and physical database mappings. Existing models use singular `Category`, plural models such as `Users` and `HubLocations`, and lowercase mapped PostgreSQL table/column names. Do not rename them to match a generic naming preference.
- Use `select` to limit returned fields when practical; use nested `select` for relations. Existing Hub Location responses use a typed `include` projection where it matches their contract, so do not mechanically rewrite working patterns.
- Avoid N+1 queries and queries in loops. Use transactions for operations that must be atomic, deterministic ordering for lists, and database constraints for concurrency-sensitive uniqueness.
- Prefer Prisma queries. Raw SQL is appropriate for migrations or database capabilities Prisma cannot represent; parameterize runtime SQL and never concatenate untrusted input.
- Add forward migrations only. Preserve existing records and previously applied migrations. Never reset a database. Confirm the target and obtain approval before changing a remote database. Keep schema, migration and generated Prisma client aligned.
- Categories, Countries, States and Cities are shared master data. Tenant-owned data must use the established tenant guard/context and constrain every read and write by the validated tenant ID. Never trust a client-supplied tenant ID without authorization.

## Pagination and API design

- Follow the target module's existing pagination contract. Hub Locations currently paginate on the server; do not remove that behavior. Do not add pagination to other endpoints unless required by the feature or needed to safely handle dataset size.
- Return only consumer-required fields and retain established sorting, filters, totals and summary semantics. Use `CommonResponseDTO` wherever applicable; do not invent module-specific response envelopes.
- Keep authentication and role checks in existing guards/decorators. In Prisma role filters and authorization decisions, always use the role `titleKey` (such as `ADMIN`, `MANAGER`, or `STAFF`) instead of role IDs. Use shared role-key constants where available; never hardcode database role IDs. Apply tenant checks to direct-ID operations as well as list operations.
- Always use async/await whenever possible for both controller, service.

## Testing and workflow

Before changing code, read this file and relevant docs, inspect Git status, the Prisma schema, and the closest controller/service/DTO/module. Identify existing reusable constants and utilities.

After changes, inspect package scripts before running them. `npm run lint` and `npm run format` modify files; do not run them as read-only checks. Use `npm run build`, relevant tests, and non-mutating lint/type checks where available. Review the final diff and report checks actually run, remaining failures and unverified behavior. Do not commit or push automatically.

Use the configured Supabase MCP for required database inspection when available. Confirm the target project, prefer read-only queries, and do not apply remote schema/data changes without approval. If it is unavailable, state that database verification was not performed.

## Business Requirements

- Read BUSINESS_RULES.md before implementing
  or modifying any business functionality.
- Follow the documented business rules,
  role permissions and tenant restrictions.
- Do not introduce undocumented business rules.
- Ask for clarification when requirements conflict.
- Update BUSINESS_RULES.md when new business
  decisions are explicitly approved.
- Do not implement future-phase requirements
  unless specifically requested.