# One Inbox

One Inbox is a local-first multi-workspace inbox and message workflow application. It uses a NestJS API, Next.js dashboard, PostgreSQL/Prisma, PostgreSQL-backed background processing, local Ollama classification, and local filesystem attachment storage.

## Start here

- New Windows development setup: [CLEAN_INSTALL.md](CLEAN_INSTALL.md)
- Production deployment procedure and guardrails: [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)
- Current verification evidence: [RELEASE_VALIDATION.md](RELEASE_VALIDATION.md)
- Backup/restore validation: [BACKUP_RESTORE_VALIDATION.md](BACKUP_RESTORE_VALIDATION.md)
- Developer/operator notes: [HANDOVER.md](HANDOVER.md)
- Confirmed operating limits: [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md)

## Local services

Copy the root and app environment examples to ignored local environment files, set matching local PostgreSQL credentials, then start only the dev database:

```powershell
docker compose up -d postgres
```

Install Ollama separately and pull `qwen2.5:7b`. Start API, worker, and frontend using the exact commands in the clean-install guide. The app does not require a hosted API or cloud service.

## Project directories

- `apps/api`: NestJS API, Prisma schema/migrations, worker, scripts, and Jest suites.
- `apps/web`: Next.js application and Playwright integration tests.
- `docker-compose.yml`: local PostgreSQL development service.
- `docker-compose.production.yml`: single-host production-oriented packaging; requires operator-managed TLS and network controls.

## Release status

The current evidence supports local demonstration. See the validation and limitations documents before attempting deployment. The clean install was not run on a pristine machine; no public deployment was attempted.
