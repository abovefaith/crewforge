# Crewforge

**Know who can do what, spot the skills your team is one sick day away from losing, and staff projects in one click.**

Crewforge is a team skills matrix with an auto-staffing engine. Rate each teammate's skills, describe what a project needs, and Crewforge suggests the smallest team that covers every requirement while spreading work across people who are less busy.

> **Live demo:** [abovefaith.github.io/crewforge](https://abovefaith.github.io/crewforge/). The demo runs entirely in the browser, so there's no sign-up and no server.

![Overview dashboard](docs/screenshots/overview.png)

## Features

| | |
|---|---|
| **Skills matrix** | Every person × every skill on one grid. Click a cell to change a level. Each column is marked **Gap** (nobody proficient), **At risk** (only one person is proficient, so losing them leaves the skill uncovered) or **Healthy**. |
| **Auto-staff** | Picks a minimal team for a project's requirements, explains who covers what, and says when a requirement can't be met and who is closest to meeting it. |
| **Risk overview** | A dashboard of skill gaps, single points of failure, people who could be trained to cover them, and understaffed projects. |
| **People & projects** | Full create/read/update/delete with validation (including duplicate emails), search, and filtering by skill and minimum level. |
| **Keeps data consistent** | Deleting a skill removes it from every person and project first. Deleting a person removes them from every team. |
| **Sign-in and roles** | With the real API, users sign in with email and password. **Viewers** can read, **editors** can also change data, and **admins** can also manage accounts. |

<p>
  <img src="docs/screenshots/skills.png" alt="Skills matrix" width="49%">
  <img src="docs/screenshots/projects.png" alt="Projects with staffing coverage" width="49%">
</p>

## The interesting part: auto-staffing

Choosing the smallest group of people who together cover a set of skills is the **Set Cover problem**, which is NP-hard. Crewforge uses the classic **greedy approximation**, which is guaranteed to be within a factor of ln *n* of optimal:

1. Throw out requirements nobody can meet and report them separately, so the algorithm always finishes.
2. Repeatedly pick the person who covers the most *still uncovered* requirements.
3. Break ties by **lighter workload** (fewer current projects), then by **how far they exceed the required levels**, then by name, so the result is always the same.
4. Do a **reverse-delete pass** that drops anyone a later pick made redundant. Greedy alone can keep an early pick whose skills are later fully covered by others.

See [`team-builder.ts`](src/app/core/domain/team-builder.ts) and its [tests](src/app/core/domain/team-builder.spec.ts). There is a test case for each rule above, including one where the pruning pass changes the answer.

## Architecture

```
src/app/
├── core/
│   ├── models.ts              Domain types (Person, Skill, Project, SkillLevel…)
│   ├── auth/                  Sign-in state, bearer-token interceptor, route guards
│   ├── domain/                Pure, framework-free logic with unit tests
│   │   ├── team-builder.ts    Greedy set cover + pruning
│   │   ├── coverage.ts        Gap / at-risk / healthy classification
│   │   └── project-health.ts  Requirement coverage, workload per person
│   └── data/
│       ├── entity-store.ts    Generic signal store over a REST collection
│       ├── stores.ts          People / Skills / Projects stores
│       ├── workspace.ts       Facade for operations across collections (cascading deletes)
│       └── demo-backend.ts    In-browser REST backend for the live demo
├── shared/                    Small reusable UI parts: dialog, level picker, avatar…
└── features/                  Pages that load on demand: login, overview, people, skills, projects

server/                        REST API: NestJS + PostgreSQL + Prisma
├── prisma/
│   ├── schema.prisma          Tables, join tables and ON DELETE CASCADE foreign keys
│   ├── migrations/            SQL migrations
│   └── seed.ts                Loads src/app/core/data/seed.json
├── src/
│   ├── auth/                  Sign-in, JWT guard, roles, scrypt password hashing
│   ├── users/                 Account management (admins only)
│   ├── skills/ people/ projects/   Controller + service + validated DTOs per collection
│   ├── common/                Prisma error → HTTP status mapping, validation helpers
│   └── health.controller.ts   GET /health (checks the database)
└── test/                      API and auth tests against a real PostgreSQL
```

**Design decisions**

- **Signals throughout, no Zone.js.** Reads use `httpResource`, which re-fetches on its own and exposes loading and error state as signals. Writes go through `HttpClient` and update the cached list in place, so the UI reacts immediately with no re-fetch. Everything on screen is a `computed` of the store data.
- **Domain logic has no Angular dependencies.** The algorithms are plain TypeScript functions. That keeps them easy to test and to explain, and they could move to a backend unchanged.
- **One generic store.** `EntityStore<T>` holds the CRUD pattern in one place, and each collection is a three-line subclass.
- **One REST contract, three backends.** The real API ([`server/`](server/)), a `json-server` mock and the demo build's `HttpInterceptor` (which answers from `localStorage`) all serve the same `GET/POST /things` and `PATCH/DELETE /things/:id` with the same JSON. The app code is identical in every mode; only the environment file changes.
- **Relational where it counts.** The API keeps the nested JSON the frontend uses (`person.skills[]`, `project.memberIds[]`), but in PostgreSQL those are join tables with foreign keys. Deleting a skill or person cascades in the database, references to missing records are rejected, and emails are unique regardless of case.
- **Secure by default.** Every API route requires a signed-in user unless it is explicitly marked public (only `/health` and `/auth/login` are). See [Authentication](#authentication).
- **Accessibility built in.** Dialogs use the native `<dialog>` element, so focus is trapped inside and Escape closes it. Level pickers are real radio groups, matrix cells are labelled buttons, and status is never shown by colour alone. Form errors are linked to their fields with `aria-describedby`.
- **Strict everywhere.** TypeScript `strict`, Angular `strictTemplates`, and template warnings (extended diagnostics) treated as errors.

## Tech stack

**Frontend:** Angular 22 (standalone components, signals, zoneless, new control flow) · TypeScript · Tailwind CSS 4 · RxJS · Vitest

**Backend:** NestJS 12 · PostgreSQL 17 · Prisma 7 · class-validator · JWT (`@nestjs/jwt`) · `@nestjs/throttler`

**Tooling:** GitHub Actions + GitHub Pages · json-server (optional mock API)

## Getting started

```bash
npm install
npm run server:install
cp server/.env.example server/.env
```

**Option A: the real API (NestJS + PostgreSQL, with sign-in)**

1. Start a PostgreSQL database. Use either:
   - **Docker:** `npm --prefix server run db:up`. The default `DATABASE_URL` in `server/.env` already points at it.
   - **No Docker:** `npx --prefix server prisma dev`. Copy the `postgres://…` URL it prints into `DATABASE_URL` in `server/.env`. Also copy the shadow database URL (port 51215) into `SHADOW_DATABASE_URL`; `db:migrate` needs it.
2. Fill in the auth settings in `server/.env`:
   - `JWT_SECRET`: a random string of at least 32 characters. Generate one with:

     ```bash
     node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
     ```
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 10 characters): the first admin account. It is created at startup while there are no users yet.
3. Start the API and the app:

   ```bash
   npm run api        # migrates, seeds an empty database, starts http://localhost:3000 in watch mode
   npm start          # http://localhost:4200, then sign in with ADMIN_EMAIL / ADMIN_PASSWORD
   ```

`npm run api:reset` restores the sample data. It also removes all user accounts, so the admin is created again from `.env` on the next start. `npm --prefix server run db:studio` opens Prisma Studio to browse the tables.

**Option B: mock API (json-server, no database, no sign-in)**

```bash
npm run api:mock     # http://localhost:3000, data kept in db.json
npm run start:mock   # http://localhost:4200
```

**Option C: demo mode, no API at all**

```bash
npm run start:demo
```

In demo mode, use **Reset demo data** in the footer.

Options A and B both use port 3000, so run only one at a time.

### Changing the database schema

Edit `server/prisma/schema.prisma`, then run `npm --prefix server run db:migrate -- --name <change>`. This creates a migration in `server/prisma/migrations/` and applies it. Commit the migration.

## Authentication

The API uses **email and password sign-in** and **JWT bearer tokens**. Every route except `GET /health` and `POST /auth/login` needs an `Authorization: Bearer <token>` header. Without one, the API answers `401`.

### Roles

Each role can do everything the roles above it in this table can do.

| Role | Can |
|---|---|
| `VIEWER` | Read skills, people and projects |
| `EDITOR` | Also create, edit and delete skills, people and projects (including auto-staffing) |
| `ADMIN` | Also manage user accounts (`/users`) |

A role change applies to the user's existing tokens straight away, because the API loads the user on every request. Doing something the role doesn't allow returns `403`.

### Endpoints

| Method and path | Who | What |
|---|---|---|
| `POST /auth/login` | anyone | `{ email, password }` → `{ accessToken, tokenType, expiresIn, user }`. Rate-limited per IP. |
| `GET /auth/me` | signed in | The current user |
| `POST /auth/password` | signed in | `{ currentPassword, newPassword }` → a new token. All older tokens stop working. |
| `POST /auth/logout-all` | signed in | Signs the user out on every device |
| `GET /users`, `GET /users/:id` | admin | List or read accounts (password hashes are never returned) |
| `POST /users` | admin | `{ email, name, password, role }` |
| `PATCH /users/:id` | admin | Change `name`, `role` or `password`. Setting a password signs that user out everywhere. |
| `DELETE /users/:id` | admin | Delete an account. You can't delete yourself or the last admin. |

Try it with curl:

```bash
TOKEN=$(curl -s -X POST localhost:3000/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@crewforge.local","password":"<ADMIN_PASSWORD>"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')
curl localhost:3000/skills -H "Authorization: Bearer $TOKEN"
```

### How it's secured

- **Passwords** are hashed with scrypt from Node's built-in crypto module, with a random salt per password. The hash records its own cost settings, so they can be raised later. Passwords must be 10–128 characters.
- **Tokens** are HS256-signed JWTs that last `JWT_TTL_SECONDS` (8 hours by default). The API refuses to start if `JWT_SECRET` is shorter than 32 characters.
- **Revocation.** Each token carries the user's `tokenVersion`. Changing the password or calling logout-all increments it, which makes every earlier token invalid. Deleted users are rejected immediately.
- **Sign-in protection.** Wrong passwords and unknown emails get the same error and take the same time, so attackers can't tell which accounts exist. Sign-in is limited to `LOGIN_RATE_LIMIT` attempts per IP per minute (10 by default); more than that returns `429`. Behind a proxy or load balancer, set `TRUST_PROXY` so the limit counts real client IPs.
- **Accounts can't be locked out.** There is always at least one admin.
- **In the browser,** the token is kept in `localStorage` and sent only to the configured `apiUrl`. A `401` from the API signs the user out. Signing out reloads the page, so no cached data survives the session.

> **Trade-off:** a token in `localStorage` can be read by any script running on the page, so a cross-site scripting (XSS) bug could leak it. Angular escapes template output by default, which keeps that risk low, and tokens expire. For stricter setups, switch to an `HttpOnly` cookie with CSRF protection.

## Testing

```bash
npm test                       # frontend, watch mode
npm run test:ci                # frontend, single run
npm --prefix server test       # API e2e tests (needs TEST_DATABASE_URL)
```

The frontend tests cover the staffing algorithm, coverage analysis, project health, people filtering, the demo backend's REST behaviour and persistence, sign-in (token storage, the interceptor and route guards), and the app shell.

The API tests run every endpoint against a real PostgreSQL. They check that responses match what the frontend expects, along with validation, the 404/409 responses and cascading deletes. They also cover authentication: missing, forged and expired tokens, each role's permissions, user management, token revocation, the rate limit and creation of the first admin. They reset their database before each test, so set `TEST_DATABASE_URL` in `server/.env` to a separate schema, never to your dev data. For example, add `?schema=test` to your `DATABASE_URL`, or `&schema=test` if it already has query parameters.

> **Using `prisma dev`?** It shares one database session across all connections, so a session setting changed by one client affects every other client. The test setup resets `search_path` after migrating the test schema for this reason. If `npm run api` ever fails with `migration persistence is not initialized`, or reports migrations as unapplied that are applied, restart the server: `npx --prefix server prisma dev stop crewforge`, then `npx --prefix server prisma dev start crewforge`. Run `start` again if `prisma dev ls` doesn't show it as running.

## Deployment

Every push to `main` runs [CI](.github/workflows/ci.yml) and [deploys the demo](.github/workflows/deploy.yml) to GitHub Pages. CI runs the frontend tests and production build, and runs the API typecheck, build and e2e tests against a PostgreSQL service container. To turn deployment on, go to **Settings → Pages → Source → GitHub Actions** once.

The demo on GitHub Pages stays serverless. To host the API, deploy `server/` to any Node host with a PostgreSQL database, such as Render, Railway, Fly.io or Azure:

1. Build with `npm ci && npm run build`.
2. Release with `npm run db:deploy`.
3. Start with `npm start`.
4. Set the environment variables:
   - `DATABASE_URL`, `PORT` and `CORS_ORIGIN`.
   - `JWT_SECRET`, freshly generated and kept in the host's secret store. Never reuse your dev secret.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the first deploy. Sign in, change the password with `POST /auth/password`, then remove `ADMIN_PASSWORD` from the host.
   - `TRUST_PROXY=1` if the host puts a proxy in front of the app (most do).
5. Serve the API over HTTPS only, since tokens and passwords travel in requests.

To point a production build at the API, set `apiUrl` to the API's URL, `useDemoBackend: false` and `auth: true` in [`environment.ts`](src/environments/environment.ts).

## Roadmap

- Drag people onto projects to assign them, with capacity measured in hours per week
- Show how skill coverage changes over time
- End-to-end tests with Playwright
- Dark mode
- Role-aware UI: hide edit controls from viewers (the API already rejects their changes)
- Account management and password change pages in the app (the API endpoints exist)
- Let people rate their own skills by linking user accounts to people
