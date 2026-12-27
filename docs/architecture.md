# From a brief to a reviewed SRS

React Router serves a shared project list and detail view. Express authenticates email and password accounts with Argon2id. Only a trusted local provisioning command creates staff. An HttpOnly, SameSite cookie carries an opaque session identifier. PostgreSQL stores its digest and expiry. The server reloads the current user and role for each request and revokes the session at sign-out. Restarting the single local server preserves sessions and marks interrupted runs failed.

| Identity | Express permissions                                                         |
| -------- | --------------------------------------------------------------------------- |
| Client   | Create and read owned projects, view drafts and decide once per version     |
| Employee | Read assigned projects, inspect runs and start new ones                     |
| Admin    | Read all projects, set or clear the single employee, inspect and start runs |

The [project routes](../apps/api/src/projects.ts) scope reads and writes on the server. Clients receive draft content and decisions without staff timelines or raw transcript fields. Generated content may quote the source. Treat the transcript as material that can inform a client-facing document.

## Follow the fixture call

1. `POST /api/projects/:id/runs` saves the project's brief, the submitted transcript and the adapter name. It returns 202 with a run ID. Input is plain text from any source.
2. [executeRun](../apps/api/src/runs.ts) reads the saved row and passes it to [generate](../apps/api/src/harness/index.ts). This module only needs a snapshot, model function and event sink. The [harness tests](../apps/api/test/harness.test.ts) run it without Express, React or a database.
3. Nonempty lines receive consecutive IDs starting at 1, brief first. For the README example the [fixture](../apps/api/src/harness/fixture.ts) responds to request 1 with `get_source_segment({"segmentId":2})`. The harness checks the exact tool name, strict argument schema and array bounds. Only this run's second segment is available to that call.
4. The next request carries the result and original call ID. The [OpenAI adapter](../apps/api/src/harness/openai.ts) supplies fixed instructions separately from untrusted source data. The model never selects a database, run ID or additional tool. The loop allows eight requests and 60 seconds by default.
5. Zod checks [the SRS structure](../packages/contracts/src/index.ts) and the harness checks every requirement citation against the snapshot. This verifies references exist. A human still needs to judge whether the source supports each claim and whether unresolved questions are complete.
6. A PostgreSQL transaction locks the project row, allocates the next version and saves the draft, completion event and successful status together. A failed attempt records a safe error. A retry creates a new run. The review table uses the draft ID as its primary key so duplicate decisions cannot replace an earlier one.

Open **Drafting runs** as staff to see the ordered requests, call, result, validation and final outcome. Events use short descriptions and omit provider payloads, credentials and reasoning. The server runs work in process. Production authentication, distributed workers, calls, recording and transcription are outside this demo.
