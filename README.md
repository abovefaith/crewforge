# Crewforge

**Know who can do what, spot the skills your team is one sick day away from losing, and staff projects in one click.**

Crewforge is a team skills matrix with an auto-staffing engine. Rate each teammate's skills, describe what a project needs, and Crewforge suggests the smallest team that covers every requirement while spreading work across people who are less busy.

> **Live demo:** _add your GitHub Pages URL here after the first deploy_. The demo runs entirely in the browser, so there's no sign-up and no server.

![Overview dashboard](docs/screenshots/overview.png)

## Features

| | |
|---|---|
| **Skills matrix** | Every person × every skill on one grid. Click a cell to change a level. Each column is marked **Gap** (nobody proficient), **At risk** (only one person is proficient, so losing them leaves the skill uncovered) or **Healthy**. |
| **Auto-staff** | Picks a minimal team for a project's requirements, explains who covers what, and says when a requirement can't be met and who is closest to meeting it. |
| **Risk overview** | A dashboard of skill gaps, single points of failure, people who could be trained to cover them, and understaffed projects. |
| **People & projects** | Full create/read/update/delete with validation (including duplicate emails), search, and filtering by skill and minimum level. |
| **Keeps data consistent** | Deleting a skill removes it from every person and project first. Deleting a person removes them from every team. |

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
└── features/                  Pages that load on demand: overview, people, skills, projects
```

**Design decisions**

- **Signals throughout, no Zone.js.** Reads use `httpResource`, which re-fetches on its own and exposes loading and error state as signals. Writes go through `HttpClient` and update the cached list in place, so the UI reacts immediately with no re-fetch. Everything on screen is a `computed` of the store data.
- **Domain logic has no Angular dependencies.** The algorithms are plain TypeScript functions. That keeps them easy to test and to explain, and they could move to a backend unchanged.
- **One generic store.** `EntityStore<T>` holds the CRUD pattern in one place, and each collection is a three-line subclass.
- **The live demo needs no server.** Production builds register an `HttpInterceptor` that answers the same REST API from `localStorage`. Development uses a real `json-server`. The app code is identical in both modes; only the environment file changes.
- **Accessibility built in.** Dialogs use the native `<dialog>` element, so focus is trapped inside and Escape closes it. Level pickers are real radio groups, matrix cells are labelled buttons, and status is never shown by colour alone. Form errors are linked to their fields with `aria-describedby`.
- **Strict everywhere.** TypeScript `strict`, Angular `strictTemplates`, and template warnings (extended diagnostics) treated as errors.

## Tech stack

Angular 22 (standalone components, signals, zoneless, new control flow) · TypeScript · Tailwind CSS 4 · RxJS · Vitest · json-server · GitHub Actions + GitHub Pages

## Getting started

```bash
npm install

# Option A: with a local REST API
npm run api        # json-server on http://localhost:3000 (creates db.json from the seed data)
npm start          # http://localhost:4200

# Option B: demo mode, no API needed
npm run start:demo
```

To restore the sample data, stop the API, run `npm run api:reset`, then start it again. In demo mode, use **Reset demo data** in the footer.

## Testing

```bash
npm test           # watch mode
npm run test:ci    # single run
```

The tests cover the staffing algorithm, coverage analysis, project health, people filtering, the demo backend's REST behaviour and persistence, and the app shell.

## Deployment

Every push to `main` runs [CI](.github/workflows/ci.yml) (tests and a production build) and [deploys the demo](.github/workflows/deploy.yml) to GitHub Pages. To turn deployment on, go to **Settings → Pages → Source → GitHub Actions** once.

## Roadmap

- Drag people onto projects to assign them, with capacity measured in hours per week
- Show how skill coverage changes over time
- End-to-end tests with Playwright
- Dark mode
# crewforge
