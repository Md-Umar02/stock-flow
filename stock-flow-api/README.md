<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
$ npx prisma generate
```

## Connect to Supabase

Set `DATABASE_URL` and `DIRECT_URL` in your private `.env` using the Supabase Connect panel and the placeholders in `.env.example`. Both URLs target the `postgres` database with `schema=stock_flow`. Use the session pooler on port 5432 for the long-running NestJS app and Prisma CLI. The direct connection is also suitable for `DIRECT_URL` when reachable. Download the Supabase CA from Database Settings. The application and admin seed use Prisma's PostgreSQL adapter, which reads `sslrootcert` relative to the working directory. Prisma 6 CLI reads `sslcert` relative to `prisma/schema.prisma`. Absolute certificate paths work for both clients.

### Existing DBeaver import

The read-only audit found all six expected tables and 38 columns in `stock_flow`. The import omitted six primary keys, four foreign keys, eight unique indexes, three secondary indexes, six ID sequences, and 11 non-ID defaults. Seven required text columns were nullable. Four Boolean fields were imported as integers. The audit found zero exact duplicate key groups, foreign key orphans, nulls in required text columns, invalid flag values, or sub-millisecond timestamps.

`prisma/supabase-import-repair.sql` is the one-time patch for that import. Review it against the live target, pause writers for the cutover, and apply it as a single transaction after approval. It retains the lowercase table and column names and preserves imported IDs. After verifying the repaired schema and sequence state, record the baseline with `npx prisma migrate resolve --applied 0_init_postgresql`. This step writes Prisma migration history and requires approval. Run `npx prisma migrate deploy` for subsequent migrations once the baseline is recorded.

The SQL uses a case- and accent-insensitive ICU collation for the six unique text fields used in identity and uniqueness checks. PostgreSQL ICU and MySQL's `utf8mb4_unicode_ci` can differ on trailing spaces and some Unicode equivalences. The original MySQL SQL and migration lock are archived in `prisma/migrations-mysql`.

### Empty PostgreSQL database

Run `npx prisma migrate deploy` with URLs for the empty PostgreSQL target to create the schema and initial reference data. The baseline creates the original starter roles and sample tenants using lowercase role keys, as expected by the backend.

## Local database MCP

The `stock-flow-db` MCP server provides `list_tables`, `describe_table`, and `read_rows` for the six application tables in `stock_flow`. The tools use read-only PostgreSQL transactions. Row previews are capped at 50 and exclude user credentials and contact fields.

Install the development dependencies, place the Supabase CA at `prisma/prod-ca-2021.crt`, and open a trusted Codex session from the repository root. The project configuration in `.codex/config.toml` registers the tool. The server reads the repository's private `.env`. Set `STOCK_FLOW_MCP_DATABASE_URL` to use an existing read-only database role. Otherwise, it uses `DATABASE_URL`. The MCP registration stores only the launcher and script path.

## Seed the company administrators

In your private `.env`, set `JWT_SECRET` and the `COMPANY_A_ADMIN_*` and `COMPANY_B_ADMIN_*` values shown in `.env.example`. Use a distinct email and employee ID for each administrator. Each password must be at least 8 characters, fit within 72 UTF-8 bytes, and include uppercase and lowercase letters, a number, and a special character.

Run the seed after the database migrations have been applied and the two companies are active.

```bash
npm run seed:admin
```

The seed matches the two groups to the active tenants named `StockFlow Company A` and `StockFlow Company B`. It creates missing administrator accounts with a membership in their company. If both identifiers match an existing active ADMIN, it can add the matching membership and preserves that account's password. An identifier or membership conflict aborts both changes. Remove both password values from `.env` after seeding.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

### Verify one onboarding email in Mailtrap Sandbox

1. In the local API's private `.env`, use the SMTP settings from a Mailtrap **Email Sandbox** inbox. Set `SMTP_FROM` to a sender address, `EMAIL_ENABLED=true`, and `FRONTEND_URL` to the frontend origin. Start the API with `npm run start:dev`. Keep this configuration separate from live email delivery.
2. Open Swagger at `http://localhost:3000/api-docs`, or use Postman with `http://localhost:3000` as the base URL. Log in as an administrator with `POST /api/auth/login` and use the returned token as a bearer token.
3. Use `GET /api/user-management/roles` to look up the Staff role ID. Send **one** `POST /api/user-management/save` with that `roleId`, an unused `employeeId`, a `name`, a unique dummy `email` such as `sandbox-onboarding-01@example.com`, `tenantIds: []`, and `isActive: true`.
4. Check for `status: true` and `data.emailDeliveryStatus: "ACCEPTED"`. Open the message in the Mailtrap inbox to verify the recipient, role, login link, and temporary credentials. SMTP acceptance records submission. Inbox inspection confirms sandbox arrival.
5. Sign in from the email link. Confirm the first-login password change is required. To exercise it via API, log in with the temporary credentials, use the restricted bearer token for `POST /api/auth/change-temporary-password` with `currentPassword`, `newPassword`, and `confirmPassword`, then log in again with the new password.

If the create response reports `FAILED` or `SKIPPED`, the account was created. Check the sandbox configuration and API logs before any further testing. Submitting the same create request again hits duplicate validation.

## Manager company access

`GET /api/tenants/my-tenants` returns `{ status, message, data }`, where `data` contains the signed-in manager's active company assignments as `{ id, name, themeKey }`. The global JWT guard checks the current account, active roles and password-change restrictions. The tenant service requires both the membership and company to be active. The endpoint does not require a selected company.

The forward migration `20261225123000_add_tenant_theme_key` adds a default theme key and maps the unambiguous sample company names from the PostgreSQL baseline. Resolve renamed or duplicate company names before assigning them a brand key. Run `prisma generate` after updating the Prisma schema.

Future tenant-owned modules such as Products, Warehouses and Inventory must import `TenantsModule`, use `@UseGuards(TenantContextGuard)` on their tenant-owned endpoints, and pass `@CurrentTenantId()` to the service. The client sends `X-Tenant-Id` for these requests. The guard checks the manager's active membership and the active tenant. Use the validated ID to constrain every query and mutation, including lookups by record ID and inventory joins. Global Category and admin user-management routes keep their existing contracts.

## Location Master and Hub Location

Point both database URLs at the intended PostgreSQL database with `schema=stock_flow`. For a remote target, confirm the database and approval before applying the migration or importing locations.

```sh
npx prisma migrate deploy
npx prisma generate
npm run seed:locations
npm run start:dev
```

The explicit seed command imports India from the installed dataset. It preserves existing IDs and activation settings. Geography is available to ADMIN, STAFF and MANAGER through `/api/locations/countries`, `/api/locations/states?countryId=…` and `/api/locations/cities?stateId=…`.

ADMIN manages the account’s sole active company through `/api/hub-locations`. The list accepts `page`, `pageSize`, `name`, `code`, `stateId`, `cityId`, `isActive`, `sortBy` and `sortDirection`. Its summary counts all hubs in that company. ADMIN and STAFF use their assigned company for `/api/hub-locations/dropdown`. MANAGER supplies the selected company in `X-Tenant-Id` for that endpoint.

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
