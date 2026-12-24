# One Inbox developer and operator handover

## Architecture

- `apps/web`: Next.js dashboard. It calls the API directly with bearer JWTs; `NEXT_PUBLIC_API_URL` is embedded at build time.
- `apps/api`: NestJS REST API, JWT auth, workspace/department authorization, ingestion adapters, inbox search, review, assignment, activity history, attachments, and health routes.
- PostgreSQL 16 and Prisma: schema/migrations under `apps/api/prisma`; migration deployment is an explicit release step.
- Worker: PostgreSQL-backed durable processing jobs. The API and worker can be split using `PROCESSING_WORKER_ENABLED`; claims are leased and bounded retries use safe error categories.
- Ollama: local classification provider, default model `qwen2.5:7b`.
- Attachments: local generated filenames under `LOCAL_STORAGE_PATH`, with metadata in PostgreSQL. Files are not exposed as a public static directory.

## Repository map

- Root: dev and production Compose files, `.env` examples, release guides, Docker deployment instructions.
- `apps/api/src/auth`, `workspaces`, `departments`, `messages`: application modules and adjacent Jest specs.
- `apps/api/src/messages/processing`: settings, durable jobs, worker/controller and tests.
- `apps/api/scripts`: read-only attachment reconciliation and local PostgreSQL backup/restore scripts.
- `apps/api/prisma`: schema and migration history.
- `apps/web/src/app`: dashboard and user-facing error boundary; `apps/web/tests` contains Playwright integration tests.

## Start local services

Start Docker Desktop, configure root `.env`, then from repository root:

```powershell
docker compose up -d postgres
```

Install/start Ollama separately and pull the configured model. In `apps/api`, configure `.env`, then install/generate/migrate/start API:

```powershell
npm ci
npx prisma generate
npx prisma migrate deploy
$env:PROCESSING_WORKER_ENABLED = 'false'
npm run start:dev
```

Run a separate worker in another `apps/api` terminal with `PROCESSING_WORKER_ENABLED=true` and `npm run start:worker`. Run the frontend from `apps/web` using `npm ci` then `npm run dev`. See [CLEAN_INSTALL.md](CLEAN_INSTALL.md) for full PowerShell setup.

## Configuration and security

API config is read from environment and `apps/api/.env` in local Nest startup; production config must be injected by the operator. Validation rejects missing/placeholder production DB/JWT settings, non-HTTPS or wildcard production CORS, invalid URLs, invalid numeric bounds, bad retry ranges, invalid confidence thresholds, and malformed JWT duration.

The API uses bcryptjs password hashing and JWT bearer authentication. Workspace services enforce active memberships and role constraints. CORS is an explicit origin list; rate limits are per-process/in-memory. Security headers and safe request/error responses are applied in `main.ts`. Do not log auth headers, message content, attachments, database URLs, or secrets.

## Database and migration operations

Use `npx prisma validate`, `npx prisma generate`, and `npx prisma migrate status` from `apps/api`. Deployment uses `npx prisma migrate deploy` only after reviewing status and a backup. Do not use `db push`, reset, or delete migrations for routine recovery. The validated development database has eight applied migrations.

## Classification and worker

The worker polls durable PostgreSQL jobs, claims with lease/fencing state, classifies with local Ollama, and records bounded retry/failure outcomes. API liveness does not depend on PostgreSQL or Ollama; readiness checks PostgreSQL only. Review processing state and failed-job endpoints through existing authenticated, workspace-scoped routes. Shutdown clears the polling timer and waits for the current poll.

## Attachments and recovery

Set `LOCAL_STORAGE_PATH`; keep it on a persistent, access-controlled volume. Reconcile read-only with `npm run attachments:reconcile` from API. Back up PostgreSQL and attachment storage in a coordinated quiet period. `scripts/backup-postgres.ps1` and `scripts/restore-postgres.ps1` use local PostgreSQL client tools; restore requires an exact confirmation and a separately provisioned target DB. See [BACKUP_RESTORE_VALIDATION.md](BACKUP_RESTORE_VALIDATION.md) for the test and its host-tool limitation.

## Health and release checks

- `GET /health/live`: process liveness.
- `GET /health/ready`: PostgreSQL query readiness.
- `npm run build`, `npm run lint`, `npm test -- --runInBand` in API.
- `npm run test:e2e -- --runInBand` in API.
- `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e` in web.
- Prisma validation/generation/status and Compose config checks are in [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md).

## Release status

Current evidence supports local demonstration and controlled, single-machine evaluation. Public deployment still requires TLS termination, firewall/rate limiting, monitoring, backup scheduling/retention, and operator validation of the production host. See [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).
