# StockFlow UI

## Local development

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The Vite development server forwards `/api` requests to `http://localhost:3000`, preserving the API prefix. To use a different local or test API, set `STOCKFLOW_API_PROXY_TARGET` in `.env.local` and restart Vite. Production hosting needs a same-origin `/api` route to the backend and an `index.html` fallback for frontend routes.

Sign in with an account issued by an administrator. First-time users must change their temporary password, then sign in again. Sessions are kept in memory, so reloading the page or signing out returns you to sign-in.

## Checks

```sh
npm run lint
npm run typecheck
npm run format:check
npm run build
```
