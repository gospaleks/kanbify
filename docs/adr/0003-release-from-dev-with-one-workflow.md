# ADR-0003 — Release from `dev` with one workflow, and version every release

- **Status:** Accepted
- **Date:** 2026-12-06
- **Affects:** `.github/workflows/release.yml`, `.github/workflows/ci.yml`,
  `.github/workflows/deploy-backend.yml`, `.github/scripts/release-version.sh`,
  `backend/Dockerfile`, `backend/src/health.controller.ts`, `docs/deployment.md`

## Context

Until December 2026 a push to `main` deployed the API (App Service) and,
independently, Vercel deployed the SPA from the same push. Nothing had a
version, so "what is running?" had no answer; the two halves deployed in
parallel, so the SPA could go live before the API it calls; and the deploy
reported success without checking that the new code was serving.

The commit history already follows Conventional Commits, which is enough to
derive a version.

## Decision

**One manually-run workflow, `release.yml`, run from `dev`, is the only way
anything reaches `main`.** It:

1. pins the commit (the head of `dev` when the button was pressed) and derives
   the next `vMAJOR.MINOR.PATCH` from the Conventional Commits since the last
   tag (`feat` → minor, `!`/`BREAKING CHANGE` → major, anything else → patch;
   the first release is `v1.0.0`);
2. runs CI against exactly that commit;
3. if `backend/` differs from the version **running** in production, builds the
   image with the version baked in, migrates the database with that image,
   deploys it, and waits until `GET /health` reports that version;
4. only then fast-forwards `main` to the commit and pushes the tag in one atomic
   push — which is what Vercel deploys the SPA from — and writes the GitHub
   Release.

The same design, and the same script, as the author's Itinera project, where it
has been in use since November 2026.

## Alternatives considered

| Alternative | Why it was rejected |
|---|---|
| **Deploy on push to `main`** (as before) | No version, parallel deploys, and a green run that does not prove the new image serves. |
| **`semantic-release` / `release-please`** | "A push publishes" (or a standing release PR) inverts the order needed here, where the deploy must succeed before a tag exists. A short shell script implements the versioning rule with no dependency, and can be run locally to preview a release. |
| **Version in `package.json` and a `CHANGELOG.md`** | The workflow would have to commit to `main`, which breaks the fast-forward from `dev`. The tag is the version; the GitHub Release is the changelog. |

## Consequences

- **A tag means "deployed and serving".**
- **Rollback is a named version:** `gh workflow run deploy-backend.yml --ref dev
  -f version=v1.0.0` redeploys an existing image without building or migrating.
  Migrations must therefore stay additive.
- **Never push to `main` and never open a pull request into it.** On a
  personal-account repository GitHub cannot restrict who updates `main` while
  still letting the workflow's `GITHUB_TOKEN` push, so this is a working
  agreement; the next release's `plan` job refuses if `main` holds a commit
  `dev` lacks.
- **Squash merges into `dev` need a Conventional title**, or the version and the
  notes lose the information.
