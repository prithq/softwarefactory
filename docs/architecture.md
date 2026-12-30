# Software Factory workspace

Better Auth owns email sign-up, sign-in, cookies and database sessions through its Prisma adapter. [Auth routes](../apps/api/src/auth.ts) expose a small same-origin JSON API and reload active roles for every request. The staff CLI and invitation transaction provision credential accounts using the same Argon2 password format. Only public client registration is open. Admins share expiring employee links manually.

[Project routes](../apps/api/src/projects.ts) scope access by ownership or current team membership. Admins manage every project. Staff see full inputs. Clients receive versioned outputs, safe activity descriptions and shared notes. Staff instructions are inputs to client-facing drafts, so avoid sensitive data in them.

## Integration points

- `POST /api/projects/:id/runs` queues a snapshot via [enqueue](../apps/api/src/tasks.ts). The separate [worker](../apps/api/src/worker.ts) claims queued work. A worker restart marks interrupted running jobs failed. Run one worker per database.
- `GET /api/projects/:id` reads execution state, history and drafts. `GET /api/projects/:id/runs/:runId/events` streams ordered updates as server-sent events until the run stops. Reconnects replay history. The dashboard refreshes other changes periodically.
- Admins send `pause`, `resume` or `cancel` as the action in `PUT /api/projects/:id/runs/:runId`. An attempt counter prevents late output commits. Pause aborts the current attempt. Resume restarts from the original snapshot and may incur another model request.
- `POST /api/projects/:id/notes` takes text and a kind. HELP is shared, REQUIREMENTS is client-confirmed, INSTRUCTION is staff-only. Staff resolve open requests via `PUT /api/projects/:id/notes/:noteId`. The worker integration can use `requestHelp` directly. Additional instructions and resolutions enter the next snapshot.
- [Communication](../apps/api/src/communication.ts) creates short-lived Realtime client secrets for owners and room-scoped Daily tokens for owners and assigned employees. The room name changes with the team. Removing access prevents fresh tokens. Already-issued tokens and established provider connections are subject to provider expiry.

## Follow the fixture call

1. `POST /api/projects/:id/runs` saves the project's brief, the submitted transcript and the adapter name. It returns 202 with a run ID. Input is plain text from any source.
2. [executeRun](../apps/api/src/runs.ts) reads the saved row and passes it to [generate](../apps/api/src/harness/index.ts). This module only needs a snapshot, model function and event sink. The [harness tests](../apps/api/test/harness.test.ts) run it without Express, React or a database.
3. Nonempty lines receive consecutive IDs starting at 1, brief first. For the README example the [fixture](../apps/api/src/harness/fixture.ts) responds to request 1 with `get_source_segment({"segmentId":2})`. The harness checks the exact tool name, strict argument schema and array bounds. Only this run's second segment is available to that call.
4. The next request carries the result and original call ID. The [OpenAI adapter](../apps/api/src/harness/openai.ts) supplies fixed instructions separately from untrusted source data. The model never selects a database, run ID or additional tool. The loop allows eight requests and 60 seconds by default.
5. Zod checks [the SRS structure](../packages/contracts/src/index.ts) and the harness checks every requirement citation against the snapshot. This verifies references exist. A human still needs to judge whether the source supports each claim and whether unresolved questions are complete.
6. A PostgreSQL transaction locks the project row, allocates the next version and saves the draft, completion event and successful status together. A failed attempt records a safe error. A retry creates a new run. The review table uses the draft ID as its primary key so duplicate decisions cannot replace an earlier one.
