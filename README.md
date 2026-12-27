# Software Factory

A local TypeScript lab for turning a brief and a pasted discovery transcript into a versioned software requirements specification (SRS). One React app and Express API serve the three roles. The default model is a deterministic fixture.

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

Local development and Prisma use the ignored root `.env.demo`. Keep any hosted database settings in `.env` separate. Exported shell variables take precedence. Verify the migration target is **127.0.0.1:55432/factory** before changing data. The old demo switcher is disabled. Legacy demo projects remain in the database and are visible to admins. They are never assigned to a new account based on its display name.

Stop the apps with Ctrl+C and run `docker compose --env-file .env.demo down`. The named volume retains the database.

## Accounts

Public [registration](http://127.0.0.1:5173/signup) creates client accounts only. Use [sign in](http://127.0.0.1:5173/login) for every role. Sessions last seven days unless you sign out. Email verification and password recovery are not implemented. Use HTTPS and set `NODE_ENV=production` for secure cookies outside local development.

Create staff accounts from a trusted terminal in the repository root. Use a new email and a unique password of at least 12 characters. This Bash example reads the password without putting it in shell history or process arguments.

```bash
read -rs -p 'New staff password: ' staff_password
printf '\n'
printf '%s' "$staff_password" | pnpm --filter @sf/api staff ADMIN ava@example.test "Ava Patel"
unset staff_password
```

Repeat with `EMPLOYEE` and another email and name for each employee. This command only creates accounts. It never upgrades an existing client.

## Walk through a draft

Register Maya and Leo as clients. Provision Ava as an admin and Sam and Jo as employees using the command above. To change accounts, sign out and sign back in, or use separate browser profiles.

1. As **Maya Chen**, create **Studio bookings** with the brief “Help members book studio rooms online.”
2. Switch to **Ava Patel** (admin). Leave the project unassigned. Paste “Members can reserve an available room.” into **Discovery transcript** and select **Generate SRS**. Inspect the timeline and the **Fixture output** label.
3. Switch to **Jo Park** (employee) or **Leo Davis** (another client). Neither can open Maya's project. Return to Maya and approve version 1.
4. As Ava, check **Test invalid output** and generate again. The failed run shows the validation error. Version 1 remains approved. Generate again with the checkbox cleared to create version 2.
5. As Maya, enter “Include cancellations” and request changes on version 2. As Ava, assign **Sam Reed**. As Sam, replace the transcript with “Members can cancel a reservation.” and generate version 3.
6. As Maya, use the version selector to inspect the original approval, the comment on version 2 and the pending third version. Each version accepts one decision. Refresh to see changes from another browser.

The fixture demonstrates the protocol using the first nonempty line of each input. It does not interpret a meeting. For a live run, set `SRS_ADAPTER=openai` and `OPENAI_API_KEY` in `.env.demo`, optionally change `OPENAI_MODEL`, and restart the API. This sends the saved source text to OpenAI and may incur costs. Never put keys in the web app or a `VITE_` variable.

## Trace and verify

See [the architecture and tool trace](docs/architecture.md). Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Use `pnpm format` for Prettier. After schema edits, use `pnpm db:migrate` for a development migration and rerun `pnpm db:generate`. Restart development after editing shared packages.

For Playwright, build first and use a disposable migrated PostgreSQL database. Set `DATABASE_URL` to its connection string. Run `pnpm exec playwright install chromium` then `pnpm test:e2e`. It launches servers on ports 5174 and 3011 in fixture mode and creates test accounts and a sample project.
