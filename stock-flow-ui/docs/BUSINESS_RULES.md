# StockFlow — Business Requirements and Rules

## 1. Purpose and scope

StockFlow is a multi-tenant inventory management application. The current frontend milestone covers only backend capabilities that are verified to exist: authentication, first-login password change, user creation and supporting role/tenant data, tenant selection, and category operations where supported. A requirement is not evidence that an API is already implemented.

The agreed rules below define intended behavior. Security and UI acceptance criteria specify how to enforce that behavior. Proposed future inventory rules and unresolved decisions are explicitly separated. Do not implement pending features without approval.

## 2. User management

| ID | Rule |
|---|---|
| USR-01 | Only ADMIN can create users. No public self-registration. |
| USR-02 | Employee ID and email must be unique. |
| USR-03 | User creation includes employee ID, name, email, role, optional phone number and active status, subject to the actual DTO. |
| USR-04 | Role assignment uses UserRoles. The current create-user flow accepts one role ID; broader multiple-role behavior is not finalized. |
| USR-05 | Users may be active or inactive. Inactive users cannot authenticate or access protected functionality. |
| USR-06 | Record the creating administrator using the authenticated identity, not a client-supplied creator ID. |
| USR-07 | The system generates the initial temporary password; the administrator does not choose it. |
| USR-08 | Every new account receives a membership in the creating ADMIN’s company. The API derives that company from exactly one active membership in an active company. |

## 3. Roles and permissions

| Capability | ADMIN | MANAGER | STAFF |
|---|---|---|---|
| Create users and assign initial role | Yes | No | No |
| Create users with a membership in their own company | Yes | No | No |
| Access tenant-scoped business data | No | Assigned active tenants only | No |
| Switch tenant | No | Yes, among authorized tenants | No |
| Change own temporary password when required | Yes | Yes | Yes |

Roles are global, not tenant-specific. Use `Roles.titleKey` (ADMIN, MANAGER, STAFF) for authorization and `displayName` for presentation. Do not infer permissions from display labels. Access requires an active account and applicable active role assignment. Other role permissions are not yet finalized. ADMIN access to user administration does not imply access to tenant business data.

## 4. Multi-tenancy

| ID | Rule |
|---|---|
| TEN-01 | All tenants share one application, one API and one database/schema. |
| TEN-02 | Only MANAGER can switch between assigned tenants. ADMIN and STAFF cannot switch. |
| TEN-03 | A manager may belong to multiple tenants through UserTenants. |
| TEN-04 | Switching between authorized tenants should not require another login. |
| TEN-05 | Duplicate user/tenant memberships are prohibited. |
| TEN-06 | Access requires an active tenant, active membership and active MANAGER assignment. |
| TEN-07 | Tenant business data must be isolated. The backend must validate tenant context on every relevant request; client selection alone is not authorization. |
| TEN-08 | Tenant-specific lists, records, mutations and exports must not expose another tenant's data. |

### Company toggle — confirmed UI requirement

- Use a single shared database and schema for both companies, with tenantId on tenant-owned records. Do not create company-specific databases, tables, API deployments or frontend modules.
- Show a company toggle in the application header for MANAGER users assigned to both active companies. Use actual tenant IDs and display names from the backend, not hardcoded company names. A manager assigned to only one company sees only that company; no unauthorized option is shown.
- The toggle selects one active tenant at a time, without logging out or reloading the entire application. All tenant-scoped reads, writes, counts, filters and exports must use that tenant context.
- Keep the active tenant in shared Redux state. On switch, reset or partition tenant-specific state, invalidate outstanding requests and fetch the selected company's data. Never display previous-company data under the new company label.
- Use the backend's verified tenant-context contract (header, token or other supported mechanism). The server must validate active manager role, membership and tenant on every scoped request, including direct record-ID access. Never trust the toggle as authorization.
- Select the sole authorized company automatically. Managers with multiple assignments choose before company data loads. Clear the selection when the session ends.
- Verify switching A to B and back, single-company membership, unauthorized tenant requests, and rapid switching with in-flight requests.
- Each company has its own tenant-scoped ADMIN. An ADMIN can create users only for their own company. MANAGER users can access and switch between the companies they’re assigned to.

## 5. Authentication and first-login password change

| ID | Rule |
|---|---|
| AUTH-01 | Generate a random temporary password when creating a user; store only its secure hash. |
| AUTH-02 | Send the temporary password through the onboarding email. The creation response reports the email outcome without including the password. |
| AUTH-03 | New users have mustChangePassword=true. |
| AUTH-04 | A successful temporary-password login grants restricted access only to password change and logout if supported. |
| AUTH-05 | The user must supply the current password, new password and confirmation. The authenticated identity determines the account. |
| AUTH-06 | Reject inactive accounts, incorrect current passwords, mismatched confirmation and a new password equal to the old password. |
| AUTH-07 | The temporary-password endpoint is available only while mustChangePassword=true. |
| AUTH-08 | On success, atomically update the password hash, set mustChangePassword=false and record passwordChangedAt. |
| AUTH-09 | The previous restricted token must no longer authorize requests after success. Require a fresh login or use a verified backend token replacement flow. |
| AUTH-10 | Normal application access is prohibited until the password change is complete. |

Implementation acceptance criteria: enforce these checks server-side, use the backend's verified password policy (the earlier proposed policy was minimum eight characters with uppercase, lowercase, number and special character; bcrypt inputs must not exceed 72 UTF-8 bytes), prevent concurrent changes from both succeeding, and never log or persist plaintext credentials in the frontend. The exact token claims, storage strategy, endpoint paths and response formats must be verified against the backend.

## 6. Frontend functional requirements

| Screen | Required behavior | Dependency |
|---|---|---|
| Login | Email/password form, validation, pending state, failure feedback, redirect based on authenticated state | Verified login API |
| Change temporary password | Current/new/confirm fields, validation, pending state, failure feedback, transition to normal login/session after success | Verified restricted-session and password-change API |
| Application shell | Role-aware navigation, profile and logout; no protected content before auth initialization | Verified session contract |
| Create user | ADMIN only; role selector and read-only company; report the onboarding email outcome | Create-user API and role/tenant options |
| User list | ADMIN-facing list scoped to the administrator’s company; loading, empty and failure states | User-list API and permission confirmation |
| Hub Location | ADMIN-only Settings page for the administrator’s assigned company; shared India location options | Location Master and Hub Location APIs |
| Company toggle | MANAGER only; toggle between two assigned active companies in the header; clear previous tenant data on switch | Assigned-tenant and tenant-context contract |
| Category management | ADMIN-only management of shared categories; list/create/edit/activate/deactivate with globally unique names, while ADMIN/MANAGER/STAFF can read active dropdown options | Global Category APIs |

Use React, TypeScript and Redux Toolkit for shared domain state. Keep password inputs and temporary password display in short-lived local state, not Redux or persistent storage. Disable repeat submissions while pending. Preserve ordinary form inputs after failures; clear sensitive values when no longer needed. Do not show success on an application-level failure. Do not implement unavailable endpoints by guessing their contracts.

### Route and state acceptance criteria

- Unauthenticated users cannot open protected routes directly.
- Restricted users cannot open normal routes directly; redirect to password change.
- Non-admin users cannot open user-creation routes or see creation controls.
- Non-managers cannot see tenant switching controls or access tenant business routes.
- Managers cannot select unassigned/inactive tenants. No tenant-scoped fetch occurs before valid context exists.
- Switching tenant clears or partitions previous tenant data and prevents stale responses from appearing.
- Logout clears sensitive state and returns to the login flow.
- STAFF receives only a minimal authorized shell or access-denied state until further permissions are defined.

### Hub Location

- ADMIN can list, create, edit and change the status of hubs in the account’s sole active company.
- ADMIN and STAFF can fetch active hub options for their sole active company. MANAGER can fetch active hub options for the selected authorized company.
- The location master is shared across companies. Hub addresses require an active Indian city, state and country, and a six-digit PIN code.
- Hub codes are unique within each company. Hubs are deactivated through a status change.

## 7. Data model context

Core entities: Users, Roles, UserRoles, Tenants, UserTenants. UserRoles links users and global roles. UserTenants links users and tenants. Category is shared across companies and its names are globally unique case-insensitively. Categories have active/inactive status, are never physically deleted, and retain existing product relationships when deactivated. Category create/update audit actors come from the authenticated user; legacy rows may have null audit actors because historical identities are not invented. Tenant-owned records, including future products and warehouses, use explicit tenant ownership.

### Category catalogue — confirmed rules

- Categories are global master data shared by Company A and Company B; Category has no tenantId.
- Only ADMIN can create, edit, activate or deactivate categories. Either company's ADMIN can manage the shared catalogue.
- Category names are trimmed and globally unique without regard to case. The database enforces this with a PostgreSQL case-insensitive unique index.
- MANAGER and STAFF can fetch active categories for dropdowns. Inactive categories are excluded from future dropdown results.
- Category deactivation is a status change only and does not alter existing product relationships. Categories are not physically deleted.
- Each new or changed category records the authenticated actor in its audit fields.

The repository's actual Prisma schema and API DTOs are the source of truth for implemented field names and types. Report conflicts with these requirements rather than silently changing business policy.

## 8. Future inventory scope — proposed, not approved for implementation

Previously discussed candidate rules: tenant-scoped products, suppliers and warehouses; tenant-unique SKU; inventory balances per product/warehouse rather than directly on the product; no negative stock; auditable stock movements; atomic balance and movement updates. Candidate movement types include STOCK_IN, STOCK_OUT, DAMAGE and RETURN. Confirm return direction, approvals, transfers and other inventory policies before implementation. Do not create these screens or APIs as part of the current frontend milestone.

## 9. Open decisions

- Who can create, update or deactivate tenants and users after initial creation?
- Who can change role assignments or tenant memberships after creation?
- Can users hold multiple active roles, and how would conflicting permissions be resolved?
- Will STAFF receive tenant access in a future version? Current policy prohibits switching and leaves business-data access undefined.
- What are the temporary password expiry, delivery and reset policies?
- What are the normal password change, forgot-password and session refresh policies?
- What are the exact permissions for category and future inventory operations?
- What are the stock approval, transfer, return and low-stock rules?
- Which login, list, role, tenant, password and category endpoints are actually implemented and ready for UI integration?

## 10. Verification and change control

Before implementing a feature, inspect the backend contract and identify applicable rule IDs. If a rule is ambiguous or conflicts with implementation, report the discrepancy and obtain clarification. Test authorized and unauthorized access, success and failure paths, first-login restrictions and tenant isolation. Do not mark a feature complete until its relevant checks have actually run; report missing APIs and unverified flows. Update this document when the owner approves a business rule change.
