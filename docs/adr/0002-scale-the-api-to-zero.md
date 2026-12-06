# ADR-0002 — Run the API on Azure Container Apps and let it scale to zero

- **Status:** Accepted
- **Date:** 2026-12-06
- **Affects:** `docs/deployment.md`, `backend/Dockerfile`,
  `backend/src/health.controller.ts`, `.github/workflows/deploy-backend.yml`,
  `.github/workflows/release.yml`, `frontend/src/lib/serverWake.ts`

## Context

Kanbify is a finished university project (AIPS course). Its deployment exists
so that someone following a link from a portfolio can open it — a few visits a
month, not a service anyone depends on.

The first deployment (March 2026) ran on Azure App Service, deployed from
GitHub Actions with a build on every push to `main`. App Service bills for its
plan every hour it exists, used or not, from a $100-a-year Azure for Students
credit. That Web App and its plan were deleted; by December 2026 the SPA was
still online, pointing at an API that no longer existed.

Requirements for the replacement:

- **The custom domain** `kanbify-api.gospaleks.rs` with a managed certificate —
  without it the refresh cookie stops travelling (ADR-0001).
- **WebSockets** — boards, chat and notifications are pushed over socket.io.
- **Near-zero cost while idle**, inside the student credit.
- **No stored deploy credential** in a public repository.

## Decision

**Run the API's Docker image on Azure Container Apps, in a standard environment
(`WorkloadProfiles` mode, Consumption profile only, shared with Itinera — see
Consequences), with `minReplicas: 0` and
`maxReplicas: 1`, 0.5 vCPU / 1 GiB, deployed from GitHub Actions through OIDC
against a user-assigned managed identity.** The image is public on GHCR, so
the app pulls it without a registry credential.

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **App Service B1** (as before) | No cold start, but ~$13/month for a process idle more than 99 % of the time. |
| **App Service F1** (free) | No custom domains, so no same-site cookie (ADR-0001). |
| **Container Apps *Express* environment** | What `az containerapp env create` produces by default with extension 1.3.x. Does not support custom domains. |
| **`minReplicas: 1`** | No cold start, but billed at the idle rate around the clock. Still the right setting for a day someone is known to be looking: one `az containerapp update --min-replicas 1`, and back afterwards. |
| **Render / Koyeb / Cloud Run** | Comparable free tiers, but a second cloud account and deploy integration, and the Azure credit would go unused. |

## Consequences

- **Idle costs nothing.** The monthly free grant (180 000 vCPU-s, 360 000 GiB-s)
  is ~100 replica-hours at this size. No Log Analytics workspace exists
  (`--logs-destination none`), so nothing bills for log ingestion.
- **The first request after ~5 idle minutes waits for a replica to start:**
  measured 2026-12-06 at **22.3 s cold against 0.14 s warm** (`GET /health`;
  the replica had scaled to zero ~6 minutes after the last request). The SPA says so: if a request is open for 2 s and the API has not
  answered for several minutes, a toast explains the wait
  (`frontend/src/lib/serverWake.ts`).
- **`maxReplicas: 1` is load-bearing.** socket.io rooms (`board:*`, `user:*`)
  and the in-process event bus live in one process; a second replica would
  deliver a board's events to only some of its viewers. Scaling out needs a
  socket.io adapter backed by Redis or Postgres first.
- **An open tab keeps the API awake.** Its WebSocket is an open connection, so
  the replica stays up while someone uses the app, and scales away ~5 minutes
  after the last one leaves.
- **Nothing may poll the API.** An uptime monitor at 5-minute intervals or
  faster keeps a replica up permanently. `/health` touches no dependency, so
  checking it does not wake the Neon database either — but it does wake the API.
- **No `trust proxy`.** The ingress forwards the client address in
  `X-Forwarded-For`, but nothing in the API reads the client IP (no rate
  limiter, no IP audit), so the hop count is not configured. Measure it before
  adding anything that does.
- **Deploys need no stored secret.** The managed identity's federated
  credential trusts one subject — this repository's `production` environment,
  which accepts jobs from `dev` only — and its only role is Contributor on the
  one Container App.
- **The environment is shared with the author's Itinera project.** An Azure for
  Students subscription allows one Container Apps environment in total, and
  Itinera's (`itinera-env`, resource group `itinera-rg`) already existed. The
  app, its secrets, its certificate binding and its deploy identity are
  Kanbify's own; the environment's lifecycle is not. Deleting `itinera-env` or
  `itinera-rg` would take this API down, and both projects' runbooks say so.
- **Reversing** is cheap: the image is unchanged, so moving to an always-on host
  is a new CNAME, a new certificate and a different deploy step.
