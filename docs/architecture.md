# Architecture

React Router in `apps/web` will group three portals in a single browser application.

| Future route | Responsibility                            |
| ------------ | ----------------------------------------- |
| /client      | Submit and review projects                |
| /employee    | Work on assigned projects                 |
| /admin       | Manage clients, employees and assignments |

All routes will use the same relative `/api` endpoints. Vite forwards them to `apps/api` in development. Production hosting should forward that path to Express and serve the SPA for browser routes.

The Express entry point validates configuration and injects the database check into the application factory. Routers handle HTTP and delegate work to feature modules. Shared error handling keeps internal details private. Future modules must enforce tenant boundaries and role permissions on the server. Projects can have zero or more assigned employees.

`packages/contracts` provides browser-safe Zod schemas and inferred response types. Only server code imports `packages/database`, which owns Prisma and the PostgreSQL adapter. The foundation includes connectivity checks only.
