# Kanbify — backend

NestJS 11 API with TypeORM (PostgreSQL) and socket.io. See the
[root README](../README.md) for the architecture and the
[deployment runbook](../docs/deployment.md) for production.

## Scripts

| Command | |
|---|---|
| `npm run start:dev` | Run with watch mode on `PORT` (default 3000) |
| `npm run build` | Compile to `dist/` |
| `npm run lint` | ESLint + Prettier (fixes what it can) |
| `npm run migration:run` | Build, then apply pending migrations to `DATABASE_URL` |
| `npm run migration:generate -- src/database/migrations/Name` | Generate a migration from entity changes |
| `npm run migration:show` | List migrations and whether each is applied |

## Configuration

Copy `.env.example` to `.env`. Every variable is validated at startup by
`src/config/env.validation.ts`; the process refuses to start and names what is
missing or invalid.

## Layout

```
src/
  auth/            register, login, refresh (httpOnly cookie), logout; global JWT guard
  board/           boards, the /boards WebSocket gateway, and listeners that broadcast board events
  board-members/   membership and roles (ADMIN, MEMBER)
  board-column/    columns and their ordering
  card/            cards: create, update, move
  card-history/    per-card audit trail, written by an event listener
  tag/             board tags
  chat/            board chat messages
  notifications/   persisted notifications and the /notifications gateway
  users/           profiles, avatars (Cloudinary), assigned cards
  common/          guards, decorators, the socket.io CORS adapter, shared helpers
  config/          environment validation and CORS origin parsing
  database/        TypeORM options, the migration DataSource and the migrations
```

## HTTP endpoints

All routes require `Authorization: Bearer <access token>` except
`POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` and
`GET /health`.

`GET /health` returns `{ status, version, timestamp }` and touches no
dependency.
