# Controlled deployment checklist

This checklist describes the production Compose configuration; it is not a claim that the stack has been deployed or publicly tested.

## Before deployment

- [ ] Choose a dedicated host and a supported Docker Desktop/Linux Docker engine with Compose v2.
- [ ] Confirm ports 3000/4000 are available or set `WEB_PORT` / `API_PORT` behind a local reverse proxy.
- [ ] Keep PostgreSQL and API ports private to the host/network where possible. Put public access behind a TLS-terminating reverse proxy and firewall.
- [ ] Use a dedicated persistent PostgreSQL volume and attachment volume; set host filesystem ACLs and backup access appropriately.
- [ ] Review [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md), including local Ollama and filesystem storage constraints.

## Environment setup

- [ ] Copy `.env.production.example` to an ignored `.env` without overwriting an existing file.
- [ ] Set unique `POSTGRES_PASSWORD` and a separate random `JWT_SECRET` of at least 32 characters.
- [ ] Keep the `DATABASE_URL` password in sync with the PostgreSQL value and URL-encode reserved characters.
- [ ] Set `API_CORS_ORIGINS` to exact HTTPS frontend origins; no wildcard.
- [ ] Set `NEXT_PUBLIC_API_URL` to the API's browser-reachable HTTPS origin; this is public build-time configuration, not a secret.
- [ ] Check request/upload limits, rate limits, JWT expiry, confidence threshold, model, worker concurrency, attempts, backoff, and lease values.
- [ ] Confirm local Ollama is reachable from containers. On Docker Desktop use `host.docker.internal`; install/pull the model on the host first.
- [ ] Confirm `.env` and backups are ignored by source control and are not included in Docker build contexts.

## Database and release

- [ ] Take a verified database backup and coordinated attachment backup before changing the database.
- [ ] Run `docker compose -f docker-compose.production.yml config` and review the rendered configuration locally without pasting secrets into logs.
- [ ] Build images with `docker compose -f docker-compose.production.yml build`.
- [ ] Start only PostgreSQL: `docker compose -f docker-compose.production.yml up -d postgres`.
- [ ] Verify PostgreSQL health before migration.
- [ ] Deploy migrations explicitly: `docker compose -f docker-compose.production.yml run --rm api npx prisma migrate deploy`.
- [ ] Start API, worker, and web: `docker compose -f docker-compose.production.yml up -d`.
- [ ] Check status/logs using safe output: `docker compose -f docker-compose.production.yml ps` and `docker compose -f docker-compose.production.yml logs --tail 100 api worker web`.
- [ ] Verify API readiness from the host: `Invoke-RestMethod http://localhost:4000/health/ready` (or the TLS proxy URL).
- [ ] Verify API liveness: `Invoke-RestMethod http://localhost:4000/health/live`.
- [ ] Verify PostgreSQL health, worker startup, Ollama `/api/tags`, and a synthetic classification request.
- [ ] Verify CORS, security headers, 401 for no/invalid token, tenant isolation, and 429 behavior.
- [ ] Run synthetic login/workspace/message/classification/review/attachment smoke tests; do not use production customer messages for test prompts.
- [ ] Run read-only attachment reconciliation and investigate discrepancies before deleting or moving files.

## Rollback and recovery

- [ ] Keep the previous application image available. Roll back the image only after checking migration compatibility; current migrations may not be reversible automatically.
- [ ] Do not run reset, `db push`, or manual destructive SQL during rollback.
- [ ] For restore, use a separate test database first and the confirmation-gated script. A production restore must be a deliberate operator action after confirming the target and recovery point.
- [ ] Stop API writes and worker while taking coordinated database and attachment backups. Restore both to a consistent point.
- [ ] Confirm application and worker readiness after recovery.

## Deployment boundary

The Compose file is single-host packaging. It does not configure TLS, public firewall policy, distributed rate limiting, automated backup scheduling, or external monitoring. Do not expose it to the public internet until operators provide those controls and run a deployment-specific security review.
