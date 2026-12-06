<p align="center">
  <img src="frontend/public/images/logo_v1.png" alt="Kanbify" width="96" />
</p>

<h1 align="center">Kanbify</h1>

<p align="center">
  A real-time, collaborative Kanban board.<br />
  <a href="https://kanbify.gospaleks.rs"><strong>kanbify.gospaleks.rs</strong></a>
</p>

---

Kanbify was built for the **Software Architecture and Design** course (*Arhitektura i
projektovanje softvera*, AIPS) at the Faculty of Electronic Engineering, University
of Niš. Several people can work on one board at the same time: moving a card,
renaming a column or posting in the board chat shows up for everyone else
immediately.

> The live demo runs on infrastructure that sleeps when nobody is using it. The
> first request after a quiet spell takes about 25 seconds while the server
> starts; the app tells you when that is happening.

## Features

- **Boards** with members and roles (admin, member).
- **Columns and cards** with drag-and-drop reordering, due dates, assignees and
  tags; filter a board by text or by member.
- **Card history** — who created, moved, edited or reassigned a card, and when.
- **Real-time updates** for every change on a board, over WebSockets.
- **Board chat** with unread counts.
- **Notifications**, live and persisted — when you are added to a board, your
  role changes, or a card is assigned to you.
- **Assigned cards** across all boards, profiles and avatars.

## Architecture

```
 Browser ──HTTPS──▶ kanbify.gospaleks.rs        Vercel — React SPA
    │
    └──HTTPS + WSS─▶ kanbify-api.gospaleks.rs   Azure Container Apps — NestJS
                         │
                         ├──▶ PostgreSQL (Neon)
                         └──▶ Cloudinary (avatars)
```

The backend is a modular NestJS monolith. Each feature (boards, members, columns,
cards, tags, card history, chat, notifications, users, auth) is a module with its
own controller, service and TypeORM entities.

Modules communicate through **domain events** rather than calling each other.
A service that changes something publishes an event (`board-card.moved`,
`board-member.added`, …) on an in-process event bus, and independent listeners
react to it:

- the **board listeners** broadcast the change to everyone viewing the board
  (socket.io room `board:<id>`);
- the **card-history listener** records it in the card's history;
- the **notification listener** stores a notification and pushes it to the
  affected user (room `user:<id>`).

Adding a reaction to an event — say, an email — means adding a listener, not
changing the service that raised it.

Authentication is a short-lived JWT access token sent as a bearer header, plus a
long-lived refresh token in an `httpOnly`, `SameSite=Strict` cookie. Both
WebSocket namespaces (`/boards`, `/notifications`) authenticate the handshake with
the access token, and joining a board's room checks board membership.

The course deliverables (in Serbian) are in [`docs/`](docs/): the architecture
(phase 1) and the persistence model (phase 2).

## Tech stack

| | |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui, TanStack Query, Zustand, React Hook Form + Zod, dnd-kit, socket.io-client |
| **Backend** | NestJS 11, TypeORM, PostgreSQL, socket.io, `@nestjs/event-emitter`, JWT, bcrypt, Cloudinary |
| **Infrastructure** | Vercel, Azure Container Apps, Neon, GitHub Container Registry, GitHub Actions (OIDC, no stored cloud credentials) |

## Running locally

Requirements: Node.js 22+, and Docker for a local database (or any PostgreSQL).

```bash
# Database
docker run -d --name kanbify-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=kanbify \
  -p 5432:5432 postgres:17-alpine

# Backend — http://localhost:3000
cd backend
cp .env.example .env          # fill in the JWT secrets and Cloudinary keys
npm ci
npm run migration:run         # creates the schema
npm run start:dev

# Frontend — http://localhost:5173
cd frontend
cp .env.example .env
npm ci
npm run dev
```

The backend validates its environment at startup and names anything missing or
invalid.

## Deployment

Releases are cut from `dev` by one workflow, which versions the release from its
Conventional Commits, deploys the API, waits until the new version is serving,
and only then moves `main` (which Vercel deploys) and tags it.

- [`docs/deployment.md`](docs/deployment.md) — the runbook
- [`docs/adr/`](docs/adr/) — the decisions behind it: one registrable domain,
  scale to zero, release from `dev`

## Repository layout

```
backend/    NestJS API (see backend/README.md)
frontend/   React SPA (see frontend/README.md)
docs/       Deployment runbook, ADRs, course deliverables
.github/    CI, release and deploy workflows
```
