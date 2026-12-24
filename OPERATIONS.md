# One Inbox Operations

## Development

The API reads `apps/api/.env` through Nest `ConfigModule`; the web app reads `apps/web/.env.local`. Copy the example files and replace placeholders. The root Compose file is development-only and now requires `POSTGRES_PASSWORD`; migrate an existing local setup by placing the password you already use in the root `.env` file. It does not change the database volume.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
if (-not (Test-Path apps/web/.env.local)) { Copy-Item apps/web/.env.example apps/web/.env.local }
docker compose up -d postgres
Set-Location apps/api
npx prisma migrate deploy
```

Run API and worker separately (from `apps/api`):

```powershell
$env:PROCESSING_WORKER_ENABLED = 'false'; npm run start:dev
# In a second terminal:
$env:PROCESSING_WORKER_ENABLED = 'true'; npm run start:worker
```

## Production configuration

Production startup rejects missing/placeholder JWT secrets, a missing PostgreSQL URL, wildcard or non-HTTPS CORS origins, malformed URLs, invalid numeric limits, invalid retry bounds, invalid confidence thresholds, and invalid JWT duration strings. Use a randomly generated JWT secret of at least 32 characters and keep secrets in an untracked environment file or deployment environment. Do not copy development credentials into production.

`API_CORS_ORIGINS` is a comma-separated exact origin allowlist. The API emits request IDs, safe method/status/duration JSON logs, `nosniff`, `no-referrer`, frame denial, and a restrictive API-only CSP. Login, registration, ingestion, attachment upload, and processing retry endpoints have configurable per-process in-memory limits (`API_RATE_LIMIT_WINDOW_MS` and route-specific `*_RATE_LIMIT_MAX`). This limiter resets on restart; behind a reverse proxy, configure the proxy's own limit and trusted client IP policy. Do not expose the API directly to the public internet without a TLS-terminating reverse proxy/firewall.

Production Compose is separate from development Compose:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.production.example .env } else { Write-Warning 'Preserving the existing .env; review it manually.' }
# Edit .env with unique secrets, database URL, HTTPS origins and public API URL.
docker compose -f docker-compose.production.yml config
docker compose -f docker-compose.production.yml build
docker compose -f docker-compose.production.yml up -d postgres
docker compose -f docker-compose.production.yml run --rm api npx prisma migrate deploy
docker compose -f docker-compose.production.yml up -d
```

The production Compose stack publishes web and API ports while PostgreSQL stays private to the Compose network. Place both published ports behind a TLS-terminating reverse proxy/firewall for internet access. API and worker run as the unprivileged `node` user and share a persistent attachment volume. On Docker Desktop for Windows, the default Ollama address uses `host.docker.internal`; on other hosts set `OLLAMA_BASE_URL` to a reachable local Ollama address. Ollama is optional for API readiness and is never probed by the health endpoint. No AI inference runs during health checks.

The browser needs a public API origin in `NEXT_PUBLIC_API_URL`; this is a build-time public value, not a secret. Set it to the externally reachable HTTPS API URL. The API must allow the exact frontend HTTPS origin.

## Health and logs

- `GET /health/live` and `GET /health` only report process liveness.
- `GET /health/ready` checks PostgreSQL with `SELECT 1`; it returns a safe 503 if the database is unavailable. It never exposes connection details.
- Request logs include a validated/generated correlation ID, method, status, and duration. Avoid putting credentials or message content in URL query parameters because HTTP infrastructure may log URLs.
- Worker logs use safe error categories and workspace/message identifiers, never prompt or message contents.

## Backup and restore

Install PostgreSQL client tools (`pg_dump` and `pg_restore`) on the operator machine. The backup script uses `DATABASE_URL`, stores a timestamped custom-format file locally, keeps credentials out of process arguments, and verifies the archive table of contents:

```powershell
$env:BACKUP_DIRECTORY = '..\..\backups'
./scripts/backup-postgres.ps1
```

The script reads `DATABASE_URL` from the process environment or `apps/api/.env`; no credential needs to appear in the command line.

Restoration is never automatic. It requires typing the exact target database name and may replace objects/data in that target. Prefer restoring into a separately provisioned empty test database first:

```powershell
./scripts/restore-postgres.ps1 -BackupFile '..\..\backups\oneinbox-YYYYMMDD-HHMMSS.dump' -TargetDatabaseName 'oneinbox_restore_test'
```

By default the restore script derives the connection from `apps/api/.env` and substitutes only the database name. The target database must already exist; use an isolated test instance and the script's exact confirmation prompt before restoring.

Back up the configured `LOCAL_STORAGE_PATH`/`/data/attachments` separately. For a consistent recovery point, stop API writes and the worker, then back up PostgreSQL and attachments together; otherwise database rows and files can represent different moments. Keep archives encrypted with operating-system disk protection, restrict access, and test restores regularly. Backups are local only; this project does not upload them.

## Storage reconciliation and recovery

From `apps/api`, `npm run attachments:reconcile` is read-only and reports missing files and unreferenced generated files. It will not delete data. Take a backup before any manual filesystem repair. Restart API/worker after database recovery; durable jobs recover from expired leases and retain bounded retry behavior. Migrations are applied explicitly with `npx prisma migrate deploy`; never use `db push` or reset as recovery steps.

## Configuration and remaining operational limits

The worker concurrency, retry ceiling/backoff, lease duration, model, threshold, upload limit, JSON body limit, rate limits and storage root are environment-configurable and validated. Local filesystem storage requires persistent volume backups. The in-memory rate limiter is not shared between replicas. There is no built-in metrics exporter, distributed tracing is inactive until Observe is linked, and there is no automated backup scheduler. Those need operator-managed local infrastructure before a multi-replica or higher-availability deployment.
