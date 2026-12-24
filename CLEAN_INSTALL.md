# One Inbox clean install (Windows PowerShell)

This procedure is for a new local development checkout. It does not apply to an existing database with irreplaceable data. It was reviewed against the current scripts and configuration but **was not run from a clean Windows machine**.

## Requirements

- Windows 10/11 with PowerShell 7 recommended (Windows PowerShell 5.1 also works for the listed commands).
- Node.js 22.12 or newer in the Node 22 LTS line, with npm 10 or newer. Nest's ESM dependencies require Node 20.19+ or 22.12+; use Node 22 for this project.
- Git 2.4x or newer.
- Docker Desktop with Linux containers and the Compose v2 plugin. Reserve local ports 5433, 3000, 4000, and 11434.
- Ollama for Windows and enough free disk space for the `qwen2.5:7b` model (several GB).
- Chrome or Edge for Playwright browser tests. The app itself does not require a browser automation install to run.

Check the tools in PowerShell:

```powershell
node --version
npm --version
git --version
docker version
docker compose version
ollama --version
```

## Repository and environment setup

Clone the repository using your organization's repository URL, then use the repository root for the root Compose file:

```powershell
$repo = Join-Path $env:USERPROFILE 'one-inbox'
git clone <repository-url> $repo
Set-Location $repo
```

Copy example files only when the real files do not already exist. Never overwrite an existing `.env` during setup:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path apps\api\.env)) { Copy-Item apps\api\.env.example apps\api\.env }
if (-not (Test-Path apps\web\.env.local)) { Copy-Item apps\web\.env.example apps\web\.env.local }
notepad .env
notepad apps\api\.env
notepad apps\web\.env.local
```

Set a local PostgreSQL password in root `.env` and use the same password in `apps/api/.env`'s `DATABASE_URL`. Replace the API JWT placeholder with a local random secret. Keep both files untracked and do not paste secrets into terminal commands, tickets, or chat. The web file should point `NEXT_PUBLIC_API_URL` at `http://localhost:4000`.

## Terminal 1 — PostgreSQL

Start Docker Desktop and wait for its engine to report ready. From the repository root:

```powershell
docker compose up -d postgres
docker compose ps
docker inspect --format '{{.State.Health.Status}}' one-inbox-postgres
Test-NetConnection 127.0.0.1 -Port 5433
```

The dev Compose file maps host port 5433 to PostgreSQL's container port 5432. If 5433 is occupied, change the host side of `"5433:5432"` and match that host port in `apps/api/.env`. Do not remove the named volume to fix a port or login issue.

## Terminal 2 — Ollama

Install Ollama using the [official Windows installer](https://ollama.com/download/windows), start the Ollama app/service, then pull and verify the configured model:

```powershell
ollama pull qwen2.5:7b
ollama list
Invoke-RestMethod http://localhost:11434/api/tags
```

The backend uses `OLLAMA_BASE_URL` and `OLLAMA_MODEL` from `apps/api/.env`. Keep Ollama local; ordinary startup and health checks do not require model inference.

## Terminal 3 — API and migrations

```powershell
Set-Location (Join-Path $env:USERPROFILE 'one-inbox\apps\api')
npm ci
npx prisma generate
npx prisma validate
npx prisma migrate status
npx prisma migrate deploy
```

On a genuinely new development database, `migrate status` should report pending migrations before deployment and up to date afterward. Do not run `migrate reset` or `db push` to repair setup. Start the API:

```powershell
$env:PROCESSING_WORKER_ENABLED = 'false'
npm run start:dev
```

In a second API terminal, start one worker:

```powershell
Set-Location (Join-Path $env:USERPROFILE 'one-inbox\apps\api')
$env:PROCESSING_WORKER_ENABLED = 'true'
npm run start:worker
```

The application loads `apps/api/.env`; the process variable above controls whether this process also runs the worker. Production entry points after build are `npm run start:prod` and `npm run start:worker:prod`.

## Terminal 4 — Frontend and smoke test

```powershell
Set-Location (Join-Path $env:USERPROFILE 'one-inbox\apps\web')
npm ci
npm run dev
```

Open `http://localhost:3000`, register a local account, and create a workspace. Confirm the API is alive and ready:

```powershell
Invoke-RestMethod http://localhost:4000/health/live
Invoke-RestMethod http://localhost:4000/health/ready
```

Submit a synthetic message using the UI's ingestion workflow or run the browser integration suite from `apps/web`:

```powershell
npm run test:e2e
```

The Playwright suite creates uniquely named test users, workspaces, and messages in the configured database and exercises real Ollama classification. It is not a clean-install test and currently leaves those test database rows in place. Do not point it at production or a database containing data that must remain untouched.

## Troubleshooting

- **Docker access denied / engine unavailable:** start Docker Desktop under the same Windows user running the command, wait for the Linux engine, then use `docker version` and `docker compose ps`. Do not reset Docker or remove volumes as an initial fix.
- **Port conflict:** use `Get-NetTCPConnection -LocalPort 5433,3000,4000,11434 -ErrorAction SilentlyContinue`; stop only the identified conflicting service or change the host mapping and matching environment URL.
- **PostgreSQL connection refused:** confirm the container is healthy with `docker inspect`, verify host port 5433, and compare the API URL's host, port, database, username and password locally without printing the URL.
- **Prisma EPERM on Windows:** stop API/watch/worker Node processes that may hold engine DLLs, close duplicate terminals, ensure Docker Desktop is running, and retry one Prisma command at a time. Do not delete `node_modules` or the lockfile as the first response. Use `npx prisma validate` before retrying generation.
- **Prisma schema engine error:** record the exact command and full safe error output, check database reachability and migration status, then retry after stopping Node processes. Never apply a reset or `db push` as a workaround.
- **Ollama unavailable/model missing:** start the Ollama Windows service, check `/api/tags`, rerun `ollama pull qwen2.5:7b`, and confirm the API URL/model settings. API liveness does not depend on Ollama; classification does.
- **Validation rejects config:** compare local environment variable names with `apps/api/.env.example`. Production requires a strong non-placeholder JWT secret, PostgreSQL URL, explicit HTTPS CORS origins, and valid bounded numeric settings.
