# Software Factory

One React application and one Express API serve the future Client, Employee and Admin portals. See [architecture](docs/architecture.md).

## Local setup

Use Node.js 24 LTS, pnpm 11.1.1 and Docker with Compose v2. From the repository root, copy the environment template once, keeping any existing local settings.

```sh
cp -n .env.example .env
pnpm install --frozen-lockfile
docker compose up -d --wait
pnpm db:generate
pnpm dev
```

Open [the connectivity page](http://127.0.0.1:5173). Vite proxies `/api` to Express on port 3000. The page checks process health on load and on retry. Check the database separately.

```sh
curl -i http://127.0.0.1:3000/api/health
curl -i http://127.0.0.1:3000/api/ready
```

Health returns 200 even if PostgreSQL is down. Readiness runs `SELECT 1` and returns 200 on success or 503 on failure. Stop the apps with Ctrl+C. Run `docker compose down` to stop PostgreSQL and retain the named volume.

Compose, Prisma and the API use the root `.env`. The example values are for local use only. Keep `DATABASE_URL` aligned with the Compose settings. PostgreSQL initializes credentials only on the first start of an empty volume. The web app needs no environment file. Anything prefixed with `VITE_` is public.

## Development commands

- `pnpm dev` builds shared packages and starts both development servers. Restart after editing shared packages.
- `pnpm db:migrate` runs Prisma Migrate in development. There are no models or initial migrations yet. Run `pnpm db:generate` after schema changes and before the first build, test or typecheck.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` run ESLint, strict TypeScript checks, Vitest and production builds. Use `pnpm format` for Prettier.
- For the browser smoke test, keep PostgreSQL running and stop both development servers. Run `pnpm build`, `pnpm exec playwright install chromium` and `pnpm test:e2e`. Playwright starts both servers and checks the Vite proxy, database readiness and frontend outage handling.
