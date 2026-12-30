# Software Factory

One React dashboard serves clients, admins and employees. Express uses Better Auth, Prisma and PostgreSQL. The requirements worker runs separately. The landing page and project intake work without provider keys.

## Start locally

Use Node.js 24, pnpm 11.1.1 and Docker Compose v2. From the repository root in a shell without an exported `DATABASE_URL`:

```sh
cp -n .env.example .env.demo
pnpm install --frozen-lockfile
docker compose --env-file .env.demo up -d --wait
pnpm db:generate
pnpm --filter @sf/database exec prisma migrate deploy
pnpm dev
```

Open [Software Factory](http://127.0.0.1:5173). Vite proxies `/api` to the loopback Express server on port 3000. Select **Start a project** to register, or **Sign in** to return to your dashboard. Check [liveness](http://127.0.0.1:5173/api/health) and [database readiness](http://127.0.0.1:5173/api/ready) separately.

Set `BETTER_AUTH_SECRET` in `.env.demo` to a random secret of at least 32 characters (generate with `openssl rand -hex 32`). Without one, local sessions end at server restart. Production requires a secret, HTTPS and `BETTER_AUTH_URL` set to the public origin. The migration preserves old passwords, project owners and assignments. Existing sessions expire at upgrade.

Local development and Prisma use the ignored root `.env.demo`. Keep any hosted database settings in `.env` separate. Exported shell variables take precedence. Verify the migration target is **127.0.0.1:55432/factory** before changing data. The old demo switcher is disabled. Legacy demo projects remain in the database and are visible to admins. They are never assigned to a new account based on its display name.

Stop the apps with Ctrl+C and run `docker compose --env-file .env.demo down`. The named volume retains the database.

## Accounts

Public [registration](http://127.0.0.1:5173/signup) creates client accounts only. Use [sign in](http://127.0.0.1:5173/login) for every role. Sessions last seven days unless you sign out. Email verification and password recovery are not implemented. Use HTTPS and set `NODE_ENV=production` for secure cookies outside local development.

Create staff accounts from a trusted terminal in the repository root. Use a new email and a unique password of at least 6 characters. This Bash example reads the password without putting it in shell history or process arguments.

```bash
read -rs -p 'New staff password: ' staff_password
printf '\n'
printf '%s' "$staff_password" | pnpm --filter @sf/api staff ADMIN ava@example.test "Ava Patel"
unset staff_password
```

Repeat with `EMPLOYEE` and another email and name for each employee. This command only creates accounts. It never upgrades an existing client.

## Workspace

- Clients enter a brief, choose AI only or AI with human engineers and optionally add a title. An omitted title comes from the first eight words. The preference does not assign staff automatically. They can request assistance under **Project notes**, review each draft and approve it or request changes.
- Admins search by project, client or employee and filter by status, open requests or missing assignments. Use **People** to list clients and staff, issue single-use invitation links and disable or enable employees. Share each link privately with the intended employee. Registration requires the matching email within 24 hours. Issuing another link replaces the old one. Disabling clears assignments and sessions. Use **Assigned employees** on a project to select or clear team members.
- Employees see assigned projects. They can resolve requests, add instructions for the next run and draft requirements from discovery notes or confirmed voice requirements.

## Optional providers

Set keys only in the server environment or the ignored root `.env.demo`. Never prefix them with `VITE_`. Restart after changes. Live services may incur charges.

- `DAILY_API_KEY` enables **Start video call** for a project owner with assigned employees. Team members see **Join call** on the next refresh. Leaving keeps the room open for rejoining. The client can close access early. Rooms expire after one hour. Use a Daily domain with Prebuilt enabled. No recording is requested.
- `OPENAI_API_KEY` enables **Talk to AI** for clients. Allow microphone access over HTTPS or localhost. The Realtime agent interviews the client and can request help. Clients edit and confirm a proposed summary before it becomes a project note. The app stores confirmed text and help requests, no audio.
- Set `SRS_ADAPTER=openai` with that key for the requirements harness. Run `pnpm build` then `pnpm --filter @sf/api worker` in a separate terminal beside the API. Use one worker per database. Without the worker, submitted runs stay queued. The deterministic fixture runs only in tests.

## Verification

Run `pnpm db:generate`, `pnpm build`, `pnpm typecheck`, `pnpm lint` and `pnpm test`. For browser tests use a **disposable** PostgreSQL database, export its `DATABASE_URL`, run `pnpm --filter @sf/database exec prisma migrate deploy`, install Chromium with `pnpm exec playwright install chromium` and run `pnpm test:e2e`. Playwright starts the API, worker and web app with the test adapter and provider calls disabled. See [architecture and integration points](docs/architecture.md).
