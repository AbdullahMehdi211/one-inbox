# One Inbox final release validation

## Scope and environment

Read-only inspection and focused release checks were run on the existing Windows development machine. No production environment was contacted. No schema or migration files were changed. The active PostgreSQL container is PostgreSQL 16, healthy on host port 5433. The current toolchain reports Node v26.15.1, npm 11.21.3, Docker Compose v2.40.3, and Prisma/@prisma/client 6.19.3. The clean-install guide recommends Node 22 LTS because that is the project-compatible LTS baseline; the existing checks also passed on the current Node 26 machine.

Ollama's local tags endpoint returned HTTP 200 and the configured `qwen2.5:7b` model was present. The latest Playwright run successfully exercised real classification.

## Verification matrix

| Check | Result | Evidence / command | Limitations |
|---|---|---|---|
| API production build | PASS | `npm run build` in `apps/api` | Local build only; no production image was launched. |
| API lint | PASS | `npm run lint` | Five existing warnings remain in message DTO/service/spec and attachment filename sanitation. |
| API Jest | PASS | `npm test -- --runInBand`: 24 suites, 126 tests | Unit tests do not replace deployment testing. |
| NestJS E2E | PASS | `npm run test:e2e -- --runInBand`: 1 suite, 1 test | Uses the configured local database. |
| Frontend lint | PASS | `npm run lint` in `apps/web` | No lint findings. |
| Frontend TypeScript | PASS | `npx tsc --noEmit` | A first sandboxed attempt hit EPERM writing `.tsbuildinfo`; elevated rerun passed. |
| Frontend production build | PASS | `npm run build` in `apps/web` | Built locally, not started as a production container. |
| Playwright integration | PASS | `npm run test:e2e`: 9 tests | Desktop Chrome; creates test users/workspaces/messages in the configured local database and leaves synthetic rows there. |
| Prisma formatting | PASS | `npx prisma format --schema` on a temporary schema copy | Copy matched the source; actual schema was unchanged. |
| Prisma validation | PASS | `npx prisma validate` | No schema change made. |
| Prisma Client generation | PASS | `npx prisma generate` | Generated Prisma 6.19.3 client. |
| Current DB migration status | PASS | `npx prisma migrate status`: 8 migrations, schema up to date | Existing `oneinbox` database was not altered by this check. |
| Fresh disposable `migrate deploy` | BLOCKED | Attempt against a unique empty validation DB returned `Schema engine error:` with no inner diagnostic | Database was cleaned up. This Windows schema-engine failure leaves a fresh-database migration run unverified. |
| Development Compose syntax | PASS | `docker compose --env-file .env.example config --quiet` | Syntax only; did not restart the existing database. |
| Production Compose syntax | PASS | `docker compose --env-file .env.production.example -f docker-compose.production.yml config --quiet` | Production stack was not launched. |
| PostgreSQL runtime | PASS | Docker inspect healthy; read-only SQL returned `1`; TCP 5433 reachable | Existing development container. |
| API health | PASS | Playwright checked `/health/live`, `/health/ready`, headers, and CORS | Readiness was healthy during test execution. |
| Ollama runtime/model | PASS | `/api/tags` HTTP 200; configured model present; Playwright classification passed | Local service; availability can change when stopped. |
| Attachment reconciliation | PASS | `npm run attachments:reconcile`: 0 records, 0 missing, 0 orphaned | First retry transiently failed; rerun after DB readiness checks passed. |
| PostgreSQL backup/restore | PASS | See [BACKUP_RESTORE_VALIDATION.md](BACKUP_RESTORE_VALIDATION.md) | Verified via PostgreSQL container tools with synthetic-only data; PowerShell wrapper binaries are absent on the host. |
| Clean installation on a fresh Windows machine | NOT RUN | Documented in [CLEAN_INSTALL.md](CLEAN_INSTALL.md) | Existing machine and database were retained; no pristine machine/database was created. |
| Full public deployment/security audit | NOT RUN | No public exposure or production host was attempted | TLS, firewall, operator monitoring, and multi-host controls are not in this project configuration. |

## Security and functionality regression

The final Playwright suite checked registration/login, API liveness/readiness, security headers, exact-origin CORS, workspace isolation for messages/attachments/activity, assignment, review and notes, attachment upload/download/delete, search/filter/detail, real local Ollama classification/processing, and safe 429 responses for registration and login. Backend Jest/E2E suites cover service-level ingestion, classification, workspace authorization, processing, activity, and attachment behaviors. A complete manual penetration test, mobile-browser matrix, and all five adapters against live provider systems were not performed; adapters remain simulated.

The tracked dev Compose configuration no longer contains its fixed database password; it requires a local `.env` value. The old value remains in Git history from prior content and should be rotated if that history has been shared. The current API `.env` exists locally, is covered by ignore rules, and was not printed. `git status` shows the repository's application tree as untracked, so a clean tracked release baseline/commit still needs to be established by the repository owner.

## Data and migration impact

- Prisma schema: unchanged.
- Migrations: unchanged and none applied during this validation.
- Existing `oneinbox` development database: not reset, dropped, restored over, or truncated.
- Playwright created synthetic users, workspaces, and messages in the configured development database; these records remain. Tests use unique run identifiers. The attachment test deletes its own fixture. No existing user data was deliberately used as a fixture or removed.
- Backup restore: used a separate synthetic disposable database and cleaned it up. Details and counts are in the backup report.

## Release recommendation

**Ready for local demonstration.** The current local stack, builds, automated suites, migration status, health checks, Ollama classification, and isolated native-tool backup/restore test have evidence. A clean install was not run, fresh disposable migration deployment hit a Windows schema-engine error, host PowerShell backup tools are missing, and production network controls/monitoring/scheduling remain operator-managed. Do not treat this assessment as public production readiness.
