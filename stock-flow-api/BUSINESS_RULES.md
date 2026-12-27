# StockFlow — Backend Business Requirements

**Version:** 1.0 draft | **Updated:** 2026-12-27 | **Repository:** `stock-flow-api`

## 1. Purpose and scope

StockFlow is a multi-tenant inventory and procurement application. It manages users, master data, product registration and approval, supplier relationships, and stock by hub. NestJS, Prisma and PostgreSQL (Supabase) form the backend; Supabase Storage holds uploaded images. This document defines business behavior, not coding conventions (see `AGENTS.md`).

### Delivery status

| Module                                                          | Status                            |
| --------------------------------------------------------------- | --------------------------------- |
| Authentication, tenant authorization, user management           | Reported implemented              |
| Location master, hub locations, categories                      | Reported implemented              |
| Storage and file uploads                                        | Reported implemented              |
| Supplier management API and UI                                  | Reported implemented              |
| Products, supplier mapping, approval, inventory initialization  | Next phase; proposed requirements |
| Stock movements, transfers, procurement, notifications, reports | Future phases                     |

Implementation status is based on project discussions, not repository inspection. Existing API contracts and schema must be inspected before changes. Proposed rules must be approved before implementation; do not silently change existing behavior.

## 2. Tenancy and authorization

- Company A and Company B share one application and database. Business records are isolated by tenant.
- Users and roles are global identity records. `UserRoles` associates roles; `UserTenants` associates authorized tenants. Roles use stable keys such as ADMIN, MANAGER and STAFF, not hardcoded database IDs.
- ADMIN and STAFF belong to one company and cannot switch tenants. MANAGER may switch among explicitly assigned active tenants without logging in again.
- Each tenant has its own bootstrap ADMIN. An ADMIN may manage users only within their own tenant; never grant access to another tenant through a user-management request.
- Resolve authenticated user, role, active membership and requested tenant on the server. Client headers or token claims alone do not prove current membership. Reject unauthorized or inactive access.
- Scope every business query, mutation, count, dropdown, file access and history query to the authorized tenant. Validate tenant ownership of related records, including IDs supplied by clients. Global master data is explicitly exempt from tenant filtering.
- Do not reveal another tenant's record existence, credentials, storage paths or sensitive user data through errors.
- Tenant theme selection is presentation only and never grants API authorization.

## 3. Authentication and user management

- ADMIN creates authorized users in their own tenant. No public self-registration is required.
- Generate temporary passwords, store only secure password hashes and deliver credentials through the configured email service. Never log passwords or tokens.
- Require password change at first login; restrict normal business operations until completed. Validate active user and tenant membership on protected requests.
- ADMIN manages permitted user profile, role and activation changes within tenant scope. Preserve historical audit references on deactivation.
- Bootstrap admin seed is idempotent, uses environment-provided credentials for each company and never resets an existing password unexpectedly.
- Exact role assignment, password reset, session expiry and email retry policies must follow existing implementation or be explicitly finalized before modification.

## 4. Location master

- Countries, States and Cities are shared reference data. Initial geographic scope is India only.
- Seed location data idempotently using the existing `country-state-city` approach. Avoid duplicate records on repeated runs.
- Country → State → City hierarchy must be valid. Validate selected IDs and their relationships on the server.
- Authorized users can read location dropdowns. Reuse existing APIs; do not introduce duplicate masters.

## 5. Hub location management

- HubLocations are tenant-specific. ADMIN creates, edits and activates/deactivates hubs within the authorized tenant.
- Hub code is unique within a tenant. Store the existing hub name/code, city reference, address, postal code and active status according to the actual schema.
- Derive country and state from city where applicable; do not store redundant inconsistent relationships.
- ADMIN, MANAGER and STAFF can fetch active hub dropdowns within their authorized tenant.
- Inactive hubs cannot be selected for new product registration. Preserve historical references. Future hub deactivation with existing stock requires a defined transfer or closure policy.

## 6. Category management

- Categories are intentionally global, shared by both companies. Do not add tenantId to categories.
- ADMIN from either company may manage the shared category master; changes affect both companies.
- Category names are unique case-insensitively. Validate and normalize consistently.
- All authorized roles can read active category dropdowns. Inactive categories cannot be used for new product registration.
- Preserve historical product references; do not physically delete categories in normal operations.

## 7. File storage and image uploads

- Use the existing reusable Storage module and private `stockflow-files` bucket. Storage credentials remain server-side; no frontend secret keys or public object URLs.
- Store file metadata in `FileUploads`, including tenant, bucket, path, original filename, MIME type, size, uploader, active status and timestamps (match actual schema).
- Generate collision-resistant server-controlled paths such as `{tenantId}/{featureName}/{uuid}.webp`; never trust client paths or tenant IDs.
- Validate actual image contents, permitted MIME types (JPEG, PNG, WebP), input size and decoded pixel limits. Proposed configured defaults: 5 MB input, maximum 1200-pixel dimension, WebP quality 80, orientation correction and metadata stripping. Verify actual settings before changing them.
- Return short-lived signed URLs only after tenant and feature-level access checks; do not persist signed URLs. Proposed expiry: 300 seconds.
- If object upload succeeds but metadata creation fails, attempt compensating cleanup and log cleanup failures. Storage and PostgreSQL cannot share a single atomic transaction.
- General-purpose `deleteFile` and public deletion endpoints are deferred until the owning feature defines reference checks and deletion rules. Preserve referenced objects. Failed cleanup can leave orphaned files; reconciliation is a future improvement.

## 8. Supplier management

- Suppliers are tenant-specific. ADMIN creates, updates, activates and deactivates suppliers. No physical deletion.
- ADMIN can list suppliers; ADMIN, MANAGER and STAFF can fetch authorized supplier details and active dropdowns, subject to existing endpoint contracts.
- Supplier code is unique within tenant; normalize consistently. Different tenants may reuse the same code.
- Required proposed fields: supplierCode, supplierName, phoneNumber. Optional: contactPerson, email, gstNumber, cityId, address, postalCode. Include tenantId, isActive (default true), createdById, updatedById and timestamps.
- Validate Indian phone number, GSTIN, postal code and email as applicable, and location IDs when provided. Derive country/state through city.
- Derive tenant and audit identities from authenticated context. Preserve creation audit data on updates.
- List includes supplier details, location names, active status, dates and tenant-scoped total/active/inactive counts. Dropdown includes id, supplierCode and supplierName for active suppliers only.
- Deactivation prevents new selection but preserves historical relationships. Existing supplier relationships must remain readable.
- API routes from the agreed plan: POST /suppliers, GET /suppliers, GET /suppliers/dropdown, GET /suppliers/:id, PATCH /suppliers/:id, PATCH /suppliers/:id/status. Verify actual routes and DTOs before integration.

## 9. Product management

### 9.1 V1 decisions

- STAFF can create products, correct rejected products and resubmit them. MANAGER can approve or reject pending products and is the only role that can directly modify approved product master information. ADMIN does not approve products.
- Generate SKU in the application using Node.js `crypto` as `PRD-` plus 12 uppercase hexadecimal characters (six random bytes). Enforce uniqueness per tenant in the database, retry only tenant+SKU unique collisions up to five times, and never change an SKU after product creation. Do not add ProductRevisions, ProductRevisionSuppliers or TenantSequences.
- A product has a global category, tenant-owned suppliers, an initial hub, fixed-precision cost and selling prices, returnability and an optional same-tenant uploaded image. Product requested opening stock and reorder level are nonnegative integers. Money uses `Decimal(12,2)` and cannot be negative. Currency and zero-price policy remain subject to the existing product requirements until explicitly finalized.
- Seed ProductApprovalStatus by `titleKey` with PENDING / Pending, APPROVED / Approved and REJECTED / Rejected. Never hardcode status IDs. New products start PENDING and have no inventory before approval.
- At least one active same-tenant supplier must exist at submission and approval. At most one active preferred supplier may exist per product. The database enforces the preferred-supplier uniqueness; submission and approval transactions validate the active supplier requirement.
- ProductApprovalHistory and StockHistory are append-only. Rejection remarks are required and nonblank. A rejected product has no inventory and can be corrected and resubmitted by STAFF.
- Approved product edits preserve original requested opening stock fields, inventory and historical records. They do not reset approval state or stock. Stock quantity changes are made only through dedicated inventory operations when those are implemented.
- Approval must eventually update status, initialize inventory, insert opening stock history when opening stock is greater than zero, and append approval history in one database transaction. Duplicate approval and inventory initialization must be prevented.
- Product image and tenant-owned related records must match the product tenant. Product data tables must not be available through unrestricted Supabase Data API access.

### 9.2 Database model

The database foundation uses the repository's integer IDs, PascalCase Prisma model names, lowercase mapped PostgreSQL table/column names, and existing `stock_flow` schema. Physical tables are `products`, `productapprovalstatus`, `productsuppliers`, `productapprovalhistory`, `inventory` and `stockhistory`.

| Table                  | Fields and constraints                                                                                                                                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Products               | id, tenantId, sku, productName, optional description, categoryId, statusId, costPrice, sellingPrice, returnability, optional imageId, requestedHubLocationId, requestedOpeningStock, requestedReorderLevel, isActive, createdById, optional updatedById, createdAt, updatedAt; unique tenantId + sku |
| ProductApprovalStatus  | exactly id, titleKey (unique), displayName                                                                                                                                                                                                                                                           |
| ProductSuppliers       | id, tenantId, productId, supplierId, purchasePrice, optional supplierSku and leadTimeDays, isPreferred, isActive, createdAt, updatedAt; unique tenantId + productId + supplierId                                                                                                                     |
| ProductApprovalHistory | id, tenantId, productId, optional fromStatusId, toStatusId, actionType, optional remarks, actedById, createdAt                                                                                                                                                                                       |
| Inventory              | id, tenantId, productId, hubLocationId, quantity, reorderLevel, createdAt, updatedAt; unique tenantId + productId + hubLocationId                                                                                                                                                                    |
| StockHistory           | id, tenantId, inventoryId, movementType, quantity, previousQuantity, newQuantity, referenceType, optional referenceId and remarks, createdById, createdAt                                                                                                                                            |

- Tenant consistency is enforced with composite foreign keys for product, supplier, hub, upload, inventory and user-tenant membership relationships. Supporting `(tenantId, id)` unique indexes are added to the existing tenant-owned referenced tables.
- Database checks reject negative monetary values, requested/live stock quantities, reorder levels and lead times. StockHistory movement quantity must be positive. Product SKU is immutable after insertion.
- ProductApprovalHistory and StockHistory use database triggers to reject updates and deletes. All relationships use restrictive deletion behavior so historical references are retained.
- A partial unique index allows no more than one active preferred supplier per product. Requiring an active supplier is checked by future submit and approve workflows because it spans related rows.
- Tenant-owned product tables have RLS enabled and no Data API grants to `anon` or `authenticated` in the migration; tenant policies remain a future API/security design requirement. ProductApprovalStatus is global shared data.

### 9.3 Product lifecycle

| Current state | Action                | Actor   | Result                                                                                                |
| ------------- | --------------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| New           | Submit                | STAFF   | PENDING; no inventory                                                                                 |
| PENDING       | Approve               | MANAGER | APPROVED; initialize inventory and record history                                                     |
| PENDING       | Reject                | MANAGER | REJECTED; mandatory rejection reason; no inventory                                                    |
| REJECTED      | Correct and resubmit  | STAFF   | PENDING; retain previous history                                                                      |
| APPROVED      | Modify product master | MANAGER | Keep approved status, inventory and historical data; preserve original requested opening stock fields |

- Record initial submission and each transition in append-only approval history. Preserve actor, time, old/new status, action and remarks.
- Approval is a single database transaction: validate current status and dependencies, conditionally transition PENDING to APPROVED, create initial inventory, record opening stock history if quantity > 0, and append approval history. Any failure rolls back all database changes.
- Use conditional updates/locking or equivalent concurrency controls to prevent double approval, duplicate stock initialization and approval/rejection races.
- Reject only PENDING records; mandatory nonblank reason. Do not create inventory on rejection.
- Revalidate active category, suppliers and hub at approval/resubmission. If dependencies became inactive, reject the operation with actionable error; do not silently substitute values.
- Rejected product correction and resubmission must not erase prior history or change SKU. Any authorized tenant STAFF may correct and resubmit.
- Approved product edits are direct manager-authorized master-data updates. They must not overwrite available stock, reset approval state or alter the original requested opening stock fields. No revision/change-request tables are part of V1.
- Product deactivation is proposed instead of deletion; rules for existing stock and pending transactions must be finalized first.

### 9.4 Proposed API capabilities

Create product (STAFF), list/details (authorized roles), pending approval list (MANAGER), approve/reject (MANAGER), rejected correction/resubmit (STAFF), approval history and inventory read (authorized roles). Use existing route naming, response envelopes, upload conventions and validation patterns. Do not invent final routes without inspecting the repository. List filtering may include SKU/name, category, status, supplier and hub. Hub filters must distinguish requested hub for pending records from actual inventory hubs for approved records.

## 10. Inventory and stock movement — future phase

- Inventory is the authoritative available on-hand quantity per approved product and hub. Do not duplicate mutable current stock in Products.
- Stock changes occur through dedicated stock movement operations, never arbitrary product edits. Stock history is append-only and records before/after quantities, movement type, actor, hub, reason and source reference.
- Stock-in increases quantity; stock-out decreases it; prevent negative inventory using atomic conditional updates. Use transactions and idempotency for retried requests.
- Transfers between hubs must maintain tenant isolation and quantity conservation. Decide immediate versus dispatch/receipt workflow before implementation.
- Reorder level is per product/hub. Proposed low-stock condition: quantity <= reorderLevel. Notification deduplication and retry policy are future decisions.
- Define role permissions, adjustments, returns, reservations, damaged stock and costing methods before implementing those features.

## 11. Procurement — future phase

- Supplier selection can consider quoted price, lead time and availability. Preserve actual purchase price in purchase order items rather than rewriting historical costs when quotes change.
- Proposed workflow: purchase order → manager approval → goods receipt (GRN) → stock-in → invoice/payment tracking.
- Define partial receipts, over-receipt, cancellations, taxes, invoice uniqueness and payment permissions before implementation.
- RabbitMQ, scheduled reconciliation, S3 alternatives and RAG are optional future enhancements, not current requirements.

## 12. Access matrix

| Operation                         | ADMIN        | MANAGER | STAFF               |
| --------------------------------- | ------------ | ------- | ------------------- |
| Manage own-tenant users           | Yes          | No      | No                  |
| Switch authorized tenants         | No           | Yes     | No                  |
| Manage hubs and suppliers         | Yes          | No      | No                  |
| Manage shared categories          | Yes          | No      | No                  |
| Read active master dropdowns      | Yes          | Yes     | Yes                 |
| Create product                    | No           | No      | Yes                 |
| Approve/reject product            | No           | Yes     | No                  |
| Correct/resubmit rejected product | No           | No      | Yes (ownership TBD) |
| View product cost/supplier quotes | Proposed yes | Yes     | Yes                 |
| Stock movements/procurement       | TBD          | TBD     | TBD                 |

All permissions require authenticated active membership; this matrix does not override tenant checks. Storage access is feature-authorized, not unrestricted by role.

## 13. Cross-cutting API behavior

- Validate request types, required fields, enum values, relationships and allowed state transitions on server. Reject unauthorized fields and mass assignment.
- Use existing CommonResponseDTO and HTTP conventions; distinguish authentication, authorization, validation, conflict, not-found and unexpected failures without leaking internal details. Do not return a success status for a failed mutation.
- Use deterministic ordering and frontend pagination for current list APIs. Revisit server pagination for large inventory/history datasets as a separate approved change.
- Audit mutations with authenticated actor and timestamps; preserve historical references. Do not expose password hashes, secrets or unnecessary internal metadata.
- Transactions must roll back on failure; handle errors outside transaction callbacks where appropriate. External file operations need compensating actions, not assumed database rollback.
- Follow AGENTS.md for module layout, constants, logging, DTOs, tests and Prisma conventions. Do not change unrelated modules or apply remote migrations without approval.
- Supabase database access should not unintentionally expose tenant data through public Data API roles; verify grants/RLS and storage privacy against the actual deployment. Never expose privileged keys.

## 14. Acceptance and verification

- Test each role and cross-tenant access for list, detail, mutation, dropdown, file and history operations.
- Test inactive users, memberships and master records, invalid relationships, duplicate codes/SKUs and malformed inputs.
- Test shared category visibility across companies and supplier/hub isolation.
- Test file validation, signed URL authorization, metadata failure compensation and cleanup failure logging.
- Product phase: test pending stock invisibility, required supplier mapping, rejection reason, resubmission, concurrent approvals, approval/rejection race, transaction rollback, zero opening stock and inventory uniqueness.
- Verify audit fields, deterministic lists, existing response contracts and no regressions. Run relevant unit/integration tests, lint, type-check and build; inspect database read-only when authorized. Report failures and unverified cases.

## 15. Open decisions before product implementation

1. Confirm the seven selected product decisions in section 9.1, including ADMIN product read scope.
2. Finalize SKU format/generation, monetary precision, currency and whether zero prices are allowed.
3. Finalize supplier quote requirements, preferred supplier policy and meaning of product cost price.
4. Confirm rejected-product edit ownership and pending-product edit/cancel behavior.
5. Define approved-product revision workflow, product deactivation and image replacement/cleanup ownership.
6. Confirm actual schema, API contracts, storage settings and migration state against the repositories.
7. Review the schema and requirements with `$grill-me`; obtain explicit approval before implementation.
