# Deployment

How Kanbify is deployed, why, and how to stand it up from nothing.

> **To ship a change, read §8.** Production is reached through one workflow run
> from `dev` — never by pushing or merging into `main`
> ([ADR-0003](adr/0003-release-from-dev-with-one-workflow.md)).
>
> **Changing a hostname? Read [ADR-0001](adr/0001-one-registrable-domain.md)
> first.** The domain layout is what keeps the refresh cookie working, and
> getting it wrong breaks sessions silently.

---

## 1. Topology

| Piece | Where | Notes |
|---|---|---|
| SPA (`frontend/`) | Vercel, **`kanbify.gospaleks.rs`** | Static Vite build; preview deployment per push |
| API (`backend/`) | Azure Container Apps, **`kanbify-api.gospaleks.rs`** | Scales to zero; ~25 s cold start ([ADR-0002](adr/0002-scale-the-api-to-zero.md)) |
| PostgreSQL | Neon (free tier) | Schema owned by TypeORM migrations |
| Images | `ghcr.io/gospaleks/kanbify/api` | **Public** package; the app pulls it with no credential |
| Avatars | Cloudinary | |

Azure resources (West Europe):

| Resource | Name | Resource group |
|---|---|---|
| Container App | `kanbify-api` | `kanbify-rg` |
| User-assigned managed identity (deploys) | `kanbify-deploy-id` | `kanbify-rg` |
| Container Apps environment (`WorkloadProfiles`, Consumption only, no logs) — **shared** | `itinera-env` | `itinera-rg` |

**The environment belongs to the author's Itinera project and is shared.** An
Azure for Students subscription allows exactly one Container Apps environment
in total (§3.0), so Kanbify's app lives in Itinera's. Only the environment is
shared — each app has its own secrets, scaling, certificate binding, deploy
identity and role. But **deleting `itinera-env` or `itinera-rg` deletes the
environment Kanbify runs in**, and an environment-wide setting changes for both.
If Itinera is retired, delete its app, not the environment.

**Both hostnames must stay under `gospaleks.rs`.** The refresh cookie is
`SameSite=Strict`; it travels on the SPA's cross-origin calls only because the
two hosts are the same site. On `*.vercel.app` or `*.azurecontainerapps.io`
every session ends silently when the 15-minute access token expires.

Branches: **`dev`** is where work happens. **`main`** is what is deployed, and
only `release.yml` moves it.

---

## 2. DNS (Cloudflare, zone `gospaleks.rs`)

**Every record is "DNS only" — grey cloud.** A proxied record resolves to
Cloudflare's addresses, so neither Azure nor Vercel can validate it and issue a
certificate.

| Type | Name | Value |
|---|---|---|
| `CNAME` | `kanbify-api` | the Container App's FQDN (§3.4) |
| `TXT` | `asuid.kanbify-api` | the environment's `customDomainVerificationId` (§3.4) |
| `CNAME` | `kanbify` | the per-project target Vercel shows for the domain (§5) |

The values exist only once the resources do, which is why §9 adds each record
at the step where its value becomes known.

---

## 3. Azure Container Apps — one-off setup

The workflows deploy to infrastructure that exists; they create none of it.

### 3.0 Traps

1. **`az containerapp env create` makes an *Express* environment by default**
   (`containerapp` extension 1.3.x), and Express does **not** support custom
   domains. Always pass `--environment-mode WorkloadProfiles`.
2. **A standard environment takes several minutes to create.** The spinner has
   not hung.
3. **Git Bash rewrites Azure resource ids** (`/subscriptions/…`) into Windows
   paths. `export MSYS_NO_PATHCONV=1` first — which then breaks
   `curl -o /dev/null`.
4. **`az … -o tsv` on Windows ends with CRLF.** Pipe captured values through
   `tr -d '\r'`.
5. **One environment per subscription.** Azure for Students refuses a second
   Container Apps environment in any region
   (`MaxNumberOfGlobalEnvironmentsInSubExceeded`, 2026-12-06). Use the existing
   one; create a new one only if none exists.

```bash
export MSYS_NO_PATHCONV=1
RG=kanbify-rg
LOCATION=westeurope
ENVNAME=itinera-env          # shared, see §1
ENVRG=itinera-rg
ENVID=$(az containerapp env show -n $ENVNAME -g $ENVRG --query id -o tsv | tr -d '\r')
APP=kanbify-api
```

### 3.1 Environment and app

```bash
az provider register --namespace Microsoft.App --wait
az extension add --name containerapp --upgrade

# Only if no environment exists yet (§3.0, trap 5). --logs-destination none: a
# Log Analytics workspace would be the only thing that bills while apps sleep.
# az containerapp env create --name $ENVNAME --resource-group $ENVRG \
#   --location $LOCATION --environment-mode WorkloadProfiles \
#   --logs-destination none

# The app lives in kanbify-rg; the environment is referenced by id. The first
# revision runs a placeholder image: the real one is deployed by the first
# release (§8). Secrets and variables are §3.3.
az containerapp create --name $APP --resource-group $RG \
  --environment "$ENVID" \
  --image mcr.microsoft.com/k8se/quickstart:latest \
  --ingress external --target-port 3000 --transport auto \
  --cpu 0.5 --memory 1.0Gi \
  --min-replicas 0 --max-replicas 1 \
  --revisions-mode single \
  --secrets <§3.3> --env-vars <§3.3>
```

The sizing and scaling are decisions:

- **`--min-replicas 0`** is the point of the design (ADR-0002).
- **`--max-replicas 1`** is required: socket.io rooms and the event bus are
  in-process.
- **No custom probes.** With ingress enabled the platform probes TCP on the
  target port, which Nest opens only after boot — "ready" — and which touches no
  database.
- **No registry credential.** The GHCR package is public (§6).

### 3.2 Image

`ghcr.io/gospaleks/kanbify/api:vX.Y.Z`, built by the release. A new GHCR package
starts **private**; after the first release pushes it, set it to public once:
*GitHub → Packages → api → Package settings → Change visibility → Public*. The
deploy workflow checks anonymous pullability before migrating and says so if
the package is private.

### 3.3 Secrets and environment variables

Secrets are held by the Container App and referenced with `secretref:`, so their
values never appear in `az containerapp show` or the portal.

```bash
--secrets \
  database-url='<Neon string, ending ?sslmode=verify-full>' \
  jwt-access-secret='<48 random bytes, base64>' \
  jwt-refresh-secret='<48 different random bytes, base64>' \
  cloudinary-api-secret='<Cloudinary API secret>'

--env-vars \
  NODE_ENV=production PORT=3000 \
  CORS_ORIGIN=https://kanbify.gospaleks.rs \
  DATABASE_URL=secretref:database-url \
  JWT_ACCESS_SECRET=secretref:jwt-access-secret \
  JWT_REFRESH_SECRET=secretref:jwt-refresh-secret \
  JWT_ACCESS_EXPIRY=15m JWT_REFRESH_EXPIRY=7d \
  CLOUDINARY_CLOUD_NAME=<cloud name> \
  CLOUDINARY_API_KEY=<api key> \
  CLOUDINARY_API_SECRET=secretref:cloudinary-api-secret
```

`src/config/env.validation.ts` validates the environment at boot, and the
process refuses to start on an invalid one — a typo here is a revision that
never becomes ready. Not obvious:

- **The two JWT secrets must differ** (at least 32 characters each).
- **`CORS_ORIGIN`** is the SPA's origin, exact, https, no trailing slash.
- **`?sslmode=verify-full`**, not Neon's default
  `?sslmode=require&channel_binding=require`: `verify-full` checks the
  certificate.
- **Never set `APP_VERSION`.** It is baked into the image; a variable would
  override it, every image would report the same version, and the deploy's
  wait step would time out on a deployment that worked.

### 3.4 Custom domain and certificate

The verification id belongs to the environment, so it is the same value as
Itinera's `asuid.itinera-api` record.

```bash
# For the TXT record asuid.kanbify-api
az containerapp env show -n $ENVNAME -g $ENVRG \
  --query properties.customDomainConfiguration.customDomainVerificationId -o tsv
# For the CNAME kanbify-api
az containerapp show -n $APP -g $RG --query properties.configuration.ingress.fqdn -o tsv
```

Add both records (§2), wait until `nslookup kanbify-api.gospaleks.rs` resolves,
then:

```bash
az containerapp hostname add  -n $APP -g $RG --hostname kanbify-api.gospaleks.rs
az containerapp hostname bind -n $APP -g $RG --hostname kanbify-api.gospaleks.rs \
  --environment "$ENVID" --validation-method CNAME
```

The managed certificate stays *Pending* for a few minutes before it binds.

### 3.5 The deploy identity — OIDC, no stored credential

An Azure for Students subscription sits in a university tenant where a student
cannot register an application, so there is no service principal. A
user-assigned managed identity is an ordinary resource, and a federated
credential on it needs no directory permission.

```bash
az identity create -n kanbify-deploy-id -g $RG -l $LOCATION

# Trusts jobs in this repository's `production` environment only, which accepts
# deployments from `dev` only (§6). Two credentials, one per subject format:
# on 2026-12-06 GitHub sent this repository's subject WITHOUT numeric ids,
# while the newer Itinera repository's carries them
# (`repo:<owner>@<ownerId>/<repo>@<repoId>:…`). Keeping both means a change of
# format on GitHub's side does not break deploys. Ids:
#   gh api repos/gospaleks/kanbify --jq '.owner.id, .id'
az identity federated-credential create --identity-name kanbify-deploy-id -g $RG \
  --name github-production-by-name \
  --issuer https://token.actions.githubusercontent.com \
  --subject 'repo:gospaleks/kanbify:environment:production' \
  --audiences api://AzureADTokenExchange
az identity federated-credential create --identity-name kanbify-deploy-id -g $RG \
  --name github-production \
  --issuer https://token.actions.githubusercontent.com \
  --subject 'repo:gospaleks@151999326/kanbify@1182595064:environment:production' \
  --audiences api://AzureADTokenExchange

# Contributor on the ONE Container App, nothing wider.
az role assignment create \
  --assignee-object-id "$(az identity show -n kanbify-deploy-id -g $RG --query principalId -o tsv | tr -d '\r')" \
  --assignee-principal-type ServicePrincipal --role Contributor \
  --scope "$(az containerapp show -n $APP -g $RG --query id -o tsv | tr -d '\r')"
```

If `azure/login` fails with `AADSTS700213`, the error quotes the subject GitHub
actually sent; a credential's subject must match it exactly. A new federated
credential takes up to a minute to be honoured.

---

## 4. Neon

One project, one database. The connection string ends with
`?sslmode=verify-full`.

**The free compute suspends after 5 idle minutes and has a monthly allowance.**
Nothing may touch the database on a timer: `GET /health` deliberately does not,
and no probe or monitor should call anything that does.

**Do not develop against the production database.** Use a Neon branch or a
local container (`backend/.env.example`). The schema is created and changed
only by migrations (§10).

---

## 5. Vercel

The SPA deploys through Vercel's Git integration — no workflow.

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework | Vite (build and output from `frontend/vercel.json`) |
| Production Branch | `main` |
| Environment variable (all environments) | `VITE_API_BASE_URL=https://kanbify-api.gospaleks.rs` |
| Domain | `kanbify.gospaleks.rs` — add it under *Settings → Domains*, then copy the per-project CNAME target Vercel shows into Cloudflare (§2) |

`vercel.json` has the SPA fallback, immutable caching for `assets/`, and basic
security headers. `VITE_API_BASE_URL` is compiled into the bundle, so changing
it needs a new deployment.

**Preview deployments** (`*.vercel.app`) call the production API but cannot
keep a session past 15 minutes (ADR-0001). That is expected.

---

## 6. GitHub configuration

**Repository secret**

| Name | Value |
|---|---|
| `DATABASE_URL` | the Neon string — used only by the migrate step |

**`production` environment secrets** (the environment is named `Production`;
GitHub matches environment names case-insensitively)

| Name | Value |
|---|---|
| `AZURE_CLIENT_ID` | `clientId` of `kanbify-deploy-id` |
| `AZURE_TENANT_ID` | the tenant id |
| `AZURE_SUBSCRIPTION_ID` | the subscription id |

None of the three is a credential without the federated trust; they are secrets
because the logs are public.

**The `production` environment accepts deployments from `dev` only:**

```bash
gh api -X PUT repos/gospaleks/kanbify/environments/Production --input - <<'EOF'
{ "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
EOF
gh api -X POST repos/gospaleks/kanbify/environments/Production/deployment-branch-policies \
  -f name=dev -f type=branch
```

**A ruleset protects `main`** from deletion and force pushes:

```bash
gh api repos/gospaleks/kanbify/rulesets --method POST --input - <<'EOF'
{
  "name": "main: no deletion, no force push",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/heads/main"], "exclude": [] } },
  "rules": [ { "type": "deletion" }, { "type": "non_fast_forward" } ],
  "bypass_actors": []
}
EOF
```

`release.yml` and `deploy-backend.yml` both request `id-token: write`: a called
workflow gets at most what its caller grants.

**Security settings for a public repository.** The repository was made public
on 2026-12-06. Just before, its full history (25 commits) and the logs of every
Actions run were checked for credentials, connection strings, private keys,
tokens and Azure ids: no findings (the Azure ids in the logs are masked). Once
public, GitHub's own secret scan of the history reported nothing either. Then:

- **Dependabot alerts: on.** Dependabot security *updates* are off: every bump
  goes through a person.
- **Secret scanning and push protection: on.** GitHub offers them on a personal
  repository only once it is public (a private one answers `422`).
- **Fork pull request workflows need approval** for all outside contributors —
  also public-only. `ci.yml` runs on `pull_request`, never
  `pull_request_target`, so a fork's run gets no secrets and a read-only token
  either way; the approval stops strangers running code on Actions runners.
- **Private vulnerability reporting: on.** A security problem can be reported
  privately from the Security tab instead of in a public issue.
- **Default `GITHUB_TOKEN` permissions: read.** Every workflow declares the
  permissions it needs.

```bash
gh api -X PUT repos/gospaleks/kanbify/vulnerability-alerts
gh api -X PUT repos/gospaleks/kanbify/private-vulnerability-reporting
gh api -X PATCH repos/gospaleks/kanbify --input - <<'EOF'
{ "security_and_analysis": { "secret_scanning": { "status": "enabled" },
                             "secret_scanning_push_protection": { "status": "enabled" } } }
EOF
gh api -X PUT repos/gospaleks/kanbify/actions/permissions/fork-pr-contributor-approval \
  -f approval_policy=all_external_contributors
```

---

## 7. Health and probes

`GET /health` → `{ "status": "ok", "version": "v1.0.0", "timestamp": … }`.

- It checks **no dependency**, so it never wakes Neon.
- It reports the **release** that is running; the deploy waits for it.
- It **does** wake the API. A replica stays up ~5 minutes after the last
  request, so **no uptime monitor may poll it** every 5 minutes or faster — that
  would turn the scale-to-zero deployment into an always-on one.

The platform's own TCP probes run only against a replica that already exists
and do not keep it alive.

```bash
curl -s https://kanbify-api.gospaleks.rs/health     # ~25 s if asleep
```

Measured 2026-12-06, after the first release: **22.3 s cold, 0.14 s warm**. The
replica scaled to zero ~6 minutes after the last request.

---

## 8. Releases

### 8.1 Shipping a change

```bash
gh workflow run release.yml --ref dev     # or: Actions → Release → Run workflow
gh run watch
```

| Job | What it does | Refuses when |
|---|---|---|
| `plan` | Pins the commit, computes the version, asks the API which version is running | not on `dev`; nothing new since the last tag; `main` has a commit `dev` lacks |
| `ci` | `ci.yml` on exactly that commit | any check fails |
| `backend` | Build `:vX.Y.Z`, check it is publicly pullable, migrate with it, deploy, wait for `/health` to report it | build, migration or deploy fails |
| `publish` | Fast-forward `main` and push the tag atomically (Vercel deploys the SPA from it), then the GitHub Release | the push is not a fast-forward |

`backend` is skipped when nothing under `backend/` (or the deploy workflow)
changed since the version that is **running**.

Preview the next version locally: `bash .github/scripts/release-version.sh`.

### 8.2 Versions

From the Conventional Commit subjects since the last `vX.Y.Z` tag: a `!` or
`BREAKING CHANGE:` footer → major; any `feat` → minor; anything else → patch;
no tag yet → `v1.0.0`. The tag is the source of truth, the GitHub Release is
the changelog, and `/health` reports the version baked into the running image.
`package.json` versions are not used.

### 8.3 Rolling back

```bash
gh workflow run deploy-backend.yml --ref dev -f version=v1.0.0
```

Redeploys an existing image; nothing is built or migrated (so migrations must
stay additive). The SPA: Vercel → Deployments → previous production deployment
→ *Instant Rollback*.

---

## 9. From nothing, in order

1. **Neon** — project, database, connection string with `?sslmode=verify-full`.
2. **GitHub** — repository secret `DATABASE_URL` (§6).
3. **Azure** — §3.1 (environment and app, with §3.3's secrets and variables),
   then §3.5 (identity, federated credential, role); add the three ids as
   `production` environment secrets and the branch policy (§6).
4. **DNS and certificate** — §3.4: `CNAME kanbify-api` and
   `TXT asuid.kanbify-api`, then `hostname add` and `bind`.
5. **First release** — `gh workflow run release.yml --ref dev`. It stops at
   *the image is publicly pullable*: make the package public (§3.2) and re-run
   the failed job. It then migrates, deploys, waits for `v1.0.0`, and moves
   `main`.
6. **Vercel** — set `VITE_API_BASE_URL`, add `kanbify.gospaleks.rs`, add the
   `CNAME kanbify` record Vercel asks for, and make sure a production deployment
   from `main` exists.
7. **Prove it** — open `https://kanbify.gospaleks.rs`, sign in, reload: still
   signed in means the cookie travels. Wait past 15 minutes and use the app: still
   signed in means refresh works.

---

## 10. Database migrations

```bash
cd backend
npm run migration:generate -- src/database/migrations/AddSomething   # from entity changes
npm run migration:run                                                # apply locally
```

`migration:generate` compares the entities with the database in `DATABASE_URL`,
so point it at an up-to-date development database. CI fails if any entity
change is missing its migration (`migration:generate --check`).

The first migration, `Baseline`, creates the schema as it stood in December 2026
and does nothing on a database that already has it (production's schema was
created by TypeORM `synchronize`, which is now off everywhere).

---

## 11. When something fails

| Symptom | Cause | Fix |
|---|---|---|
| Deploy stops immediately, naming a secret | §6 incomplete | Add it; nothing was built |
| *the image is publicly pullable* fails | Package still private | §3.2, then re-run the job |
| `azure/login`: *Unable to get ACTIONS_ID_TOKEN_REQUEST_URL* | `id-token: write` missing in the caller | `release.yml`'s `backend` job |
| `azure/login`: `AADSTS700213` | Federated subject mismatch | Copy the subject from the error into §3.5 |
| `az containerapp update`: `AuthorizationFailed` | Role assignment missing | §3.5 |
| Wait step loops on `unreachable`, then fails | New revision never became ready | `az containerapp revision list -n $APP -g $RG -o table`; `az containerapp logs show -n $APP -g $RG --type console` — usually an invalid variable, which the boot log names |
| Wait step loops on an old version | Revision not starting, or `APP_VERSION` set on the app | Logs as above; remove `APP_VERSION` |
| TLS/DNS error, deploy green | Certificate not bound or record proxied | §3.4, grey cloud |
| Signed out after ~15 minutes | Cookie not sent | Both hosts under `gospaleks.rs`? (ADR-0001) |

---

## 12. Cost

| Piece | Cost |
|---|---|
| Container Apps | ~$0: per-second billing only while a replica runs, inside the monthly free grant |
| Neon | free tier |
| Vercel | free (Hobby) |
| GHCR | free (public package) |
| Cloudinary | free tier |

The Azure pieces draw on the Azure for Students credit.
