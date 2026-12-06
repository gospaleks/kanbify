# ADR-0001 — Serve the SPA and the API from subdomains of one registrable domain

- **Status:** Accepted
- **Date:** 2026-12-06
- **Affects:** `docs/deployment.md`, `backend/src/auth/refresh-cookie.ts`,
  `backend/src/main.ts`, `frontend/.env.example`,
  `.github/workflows/deploy-backend.yml`

## Context

Kanbify was first deployed in March 2026 on the platforms' free hostnames: the
SPA on `kanbify-blush.vercel.app`, the API on an `*.azurewebsites.net` host.

The session is an access token in the SPA plus a long-lived refresh token in an
httpOnly cookie (`vt_refresh`), which `POST /auth/refresh` exchanges for a new
access token. Browsers send a cookie only when its `SameSite` attribute allows
the request, and the rule is about the **site** — the registrable domain — not
the origin. `vercel.app` and `azurewebsites.net` are both on the Public Suffix
List, so the two hosts were two unrelated sites, and every call from the SPA to
the API was cross-site.

With `SameSite=Strict` or `Lax` the cookie was never sent, so every session
ended when its 15-minute access token expired, with no error anywhere. The fix
made at the time (commit `0f9c23b`) was `SameSite=None`. That works only while
browsers still send third-party cookies — Safari already blocks them by default
and Chrome restricts them — and it makes `/auth/refresh` and `/auth/logout`
reachable with the user's cookie from any website.

## Decision

**Serve both halves from subdomains of `gospaleks.rs`, a domain the author
already owns:** `kanbify.gospaleks.rs` for the SPA and
`kanbify-api.gospaleks.rs` for the API. The refresh cookie goes back to
**`SameSite=Strict`**, and is scoped to `Path=/auth`.

The SPA's calls are then cross-**origin** (CORS applies, with credentials and an
explicit origin list) but same-**site**, so a Strict cookie travels. No
third-party cookie is involved.

Both DNS records are **DNS only** (not proxied) in Cloudflare: Azure and Vercel
validate ownership by resolving the record before issuing their managed
certificates, and a proxy would also sit in front of the socket.io connections.

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **Keep `SameSite=None`** on the free hostnames | Depends on third-party cookies, which browsers are removing; sessions would end silently in Safari today. Also lets any site trigger refresh and logout with the user's cookie. |
| **Proxy the API through Vercel** (`vercel.json` rewrite of `/api/*`) | One origin and no domain needed. But the socket.io connections would go through Vercel's edge, which does not proxy WebSockets to an external origin, and every request would gain a hop. |
| **Bearer refresh token in `localStorage`** | Works anywhere, but exposes the long-lived credential to any script on the page. |

## Consequences

- **The domain is load-bearing.** Moving either half to another registrable
  domain breaks sessions silently. `frontend/.env.example` and
  `docs/deployment.md` say so where the URL is set.
- **Vercel preview deployments** (`*.vercel.app`) talk to the production API but
  cannot keep a session past the access token's 15 minutes. Previews are for
  looking at screens; authentication is tested locally or in production.
- **Locally** `localhost:5173` → `localhost:3000` is same-site (the port is not
  part of the site), so the Strict cookie works in development unchanged.
