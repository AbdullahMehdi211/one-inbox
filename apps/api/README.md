# One Inbox API

The One Inbox API is a NestJS service for authenticated multi-workspace message ingestion, classification, review, assignment, activity history, processing jobs, and local attachments. PostgreSQL is accessed through Prisma; classification uses a local Ollama service.

## Local setup and operations

From the repository root, follow [CLEAN_INSTALL.md](../../CLEAN_INSTALL.md). Operational configuration, health checks, backup and restore procedures are in [OPERATIONS.md](../../OPERATIONS.md). The release and security limitations are recorded in [KNOWN_LIMITATIONS.md](../../KNOWN_LIMITATIONS.md).

The API example configuration is `.env.example`. Copy it to `.env`, set the database URL and a local JWT secret, then run:

```powershell
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

For a separate worker, run the API with `PROCESSING_WORKER_ENABLED=false` and start `npm run start:worker` in another terminal. Health routes are `GET /health/live` and `GET /health/ready`.

## Checks

```powershell
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npx prisma validate
npx prisma migrate status
```

Browser integration tests live in `../web/tests`; run them from `apps/web` with `npm run test:e2e`. They require the local PostgreSQL, API, frontend, Chrome, and Ollama model described in the clean-install guide, and create uniquely named test records in the configured development database.

The API Docker image and production Compose setup are in the repository root. Review [DEPLOYMENT_CHECKLIST.md](../../DEPLOYMENT_CHECKLIST.md) before operating the production configuration. No migration is applied automatically at application startup.
# Local message attachments

Attachments are stored on the local filesystem, outside the HTTP static paths. Set `LOCAL_STORAGE_PATH` to choose the application-managed storage directory; the default is `var/one-inbox-uploads` relative to the API process working directory. PostgreSQL stores metadata only. Uploads are one file per request using multipart field `file`, with a 10 MiB limit. Supported types are PDF, PNG, JPEG, and plain text; extension, MIME type, and basic file signatures are checked.

Use the authenticated routes under `/workspaces/:workspaceId/messages/:messageId/attachments` to upload (`POST`), list (`GET`), and download or delete by attachment ID. For local cleanup, stop the API first and remove only the configured upload directory after confirming that its contents are disposable development files.

## Message ingestion and normalization

Submit messages through the authenticated `POST /workspaces/:workspaceId/messages` route. The API validates the existing source and type enums, rejects blank text messages, limits text content to 20,000 characters, and validates optional received timestamps. Sender identifiers are normalized conservatively by source (email addresses are lowercased; WhatsApp/SMS phone punctuation is removed); original body wording is preserved. Recipient, language, normalized text, and safe source metadata are kept in `rawPayload.ingestion`. Authentication supplies the user and URL supplies the workspace; neither can be overridden in the body.

```json
{
  "source": "EMAIL",
  "type": "TEXT",
  "sender": "Customer@example.com",
  "recipient": "support@example.com",
  "subject": "Invoice question",
  "content": "Please explain this invoice.",
  "externalId": "email-123",
  "receivedAt": "2026-12-23T12:00:00.000Z",
  "originalLanguage": "en",
  "metadata": { "providerReference": "ref-123" }
}
```

Non-null external IDs are idempotent within `(workspace, source)`: duplicate submissions return a conflict and do not create another message or activity. No provider integrations, AI classification, transcription, OCR, parsing, department prediction, or automatic confirmation occurs during ingestion.

The simulated adapter route `POST /workspaces/:workspaceId/messages/ingest/:source` supports `WHATSAPP`, `EMAIL`, `SMS`, `WEB_UPLOAD`, and `API`, and is protected by the same JWT and active-workspace membership checks as ordinary message creation. It accepts JSON only, with a 256 KiB HTTP body limit; message text is limited to 20,000 characters, sender to 255, subject to 500, external IDs to 255, and safe metadata to 16 KiB, eight nesting levels, 200 object properties per level, and 500 array items. Unknown channel fields, null values, malformed timestamps, invalid email addresses, unsupported message types, and malformed metadata return a generic 400. Malformed JSON returns 400, oversized HTTP request bodies return 413, and unsupported content types return 415. Error responses do not include provider or database details.

Non-null external IDs are protected by the database unique key `(workspaceId, source, externalId)`, so simultaneous submissions cannot both commit. A retry after a successful commit receives HTTP 409 and does not create another message or activity. Identical content without an external ID remains eligible for separate message records. Ingestion logs include a generated correlation ID, workspace ID, source, outcome, duration, and a safe error category; they exclude message content and request headers.

Example PowerShell requests:

```powershell
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Method Post -Uri "$api/workspaces/$workspaceId/messages/ingest/WHATSAPP" -Headers $headers -ContentType 'application/json' -Body '{"from":"+923001112233","text":"Salam","id":"wa-demo-1","timestamp":1800000000}'
Invoke-RestMethod -Method Post -Uri "$api/workspaces/$workspaceId/messages/ingest/EMAIL" -Headers $headers -ContentType 'application/json' -Body '{"from":"customer@example.test","to":["support@example.test"],"subject":"Invoice","body":"Please explain this charge.","id":"email-demo-1"}'
Invoke-RestMethod -Method Post -Uri "$api/workspaces/$workspaceId/messages/ingest/SMS" -Headers $headers -ContentType 'application/json' -Body '{"from":"+923001112233","text":"Please call me","id":"sms-demo-1","timestamp":1800000000}'
```

These are local simulated payload adapters only. Web-upload adapter input creates message metadata; actual file bytes must use the existing authenticated attachment upload route. Run adapter and regression tests with `npm test -- --runInBand`.

Run a read-only attachment reconciliation from `apps/api` with `npm run attachments:reconcile`. It compares attachment database records with regular files in `LOCAL_STORAGE_PATH`, reports missing records/files, and makes no changes. The command deliberately has no deletion mode; `--delete-orphans` and `--cleanup` are refused.

## Background message processing

Every successfully created message now gets a durable `message_processing_jobs` row in the same PostgreSQL transaction as the message and its `CREATED` activity. HTTP ingestion returns after those records commit; the worker performs classification asynchronously using the existing local Ollama provider. Processing state is separate from `InboxMessage.status`, which remains the business review state. The new migration is `20261224100000_add_message_processing_jobs`; apply it with `npx prisma migrate deploy` after checking `npx prisma migrate status`.

The worker claims jobs with PostgreSQL `FOR UPDATE SKIP LOCKED`, so multiple API/worker processes can safely poll the same queue. A lease recovers abandoned `PROCESSING` jobs. Temporary provider or persistence unavailability uses capped exponential backoff; malformed provider results and other permanent errors fail immediately. Attempts are bounded, error categories are safe labels, and no exception text or message content is stored in the processing record. A unique message ID on the job table prevents duplicate jobs. If classification committed before a worker crash, the recovered job sees the already-updated business status and completes without classifying or auditing again.

Configuration defaults are shown in `.env.example`. All numeric values are validated at startup. `PROCESSING_JOB_LEASE_MS` must be at least 30 seconds, longer than the current 15-second Ollama request timeout. The worker runs alongside the API when `PROCESSING_WORKER_ENABLED=true` (the default). For separate local processes, leave it enabled for the worker and set it to `false` for the API process:

```powershell
# Terminal 1: API only
$env:PROCESSING_WORKER_ENABLED = 'false'
npm run start:dev

# Terminal 2: durable background worker
$env:PROCESSING_WORKER_ENABLED = 'true'
npm run start:worker
```

The production worker entrypoint is `npm run start:worker:prod` after `npm run build`. Both processes use the same local PostgreSQL database; the worker also calls the existing local Ollama endpoint.

Processing endpoints are JWT protected and workspace scoped:

- `GET /workspaces/:workspaceId/messages/:messageId/processing` returns job state, attempt counts, timestamps, and a safe error category.
- `GET /workspaces/:workspaceId/processing/failed?page=1&limit=20&errorCategory=classification_unavailable` returns paginated failed jobs for active workspace owners and administrators only (limit max: 100).
- `POST /workspaces/:workspaceId/messages/:messageId/processing/retry` resets a failed job for active workspace owners and administrators. A job that is pending, processing, retrying, or completed cannot be manually retried.

Example manual retry:

```powershell
Invoke-RestMethod -Method Post -Uri "$api/workspaces/$workspaceId/messages/$messageId/processing/retry" -Headers $headers
```

## Inbox search and filtering

Use the existing authenticated workspace listing route: `GET /workspaces/:workspaceId/messages`. It requires active workspace membership and returns only selected message fields, department and assignee summaries, and the processing status. Raw payloads, attachment paths, and unnecessary processing metadata are not included. Search is performed in PostgreSQL with case-insensitive partial matching across content, sender, subject, and external ID.

Supported query parameters:

- `search` (up to 200 characters), `departmentId`, `source`, `status`, `processingStatus`, and `assignedToId`
- `dateFrom` and `dateTo` filter `receivedAt`; date-only `dateTo` includes the full UTC day
- `minConfidence` and `maxConfidence` range from 0 to 1
- `view`: `all`, `unassigned`, `my_assigned`, `needs_review`, `confirmed`, or `failed_processing`
- `page` (default 1), `limit` (default 20, maximum 100), `sortBy=createdAt`, and `sortOrder=asc|desc` (default `desc`)

The `my_assigned` view derives the assignee from the authenticated user. Conflicting combinations, such as `view=my_assigned&assignedToId=<different-user>` or `view=confirmed&status=REJECTED`, return 400. Department and assigned-user filters are constrained to the current workspace; assigned users must have active membership. All result and count queries share the same filter and run in a repeatable-read transaction. Ordering uses message ID as a stable secondary key.

Example:

```powershell
$query = 'search=invoice&source=EMAIL&status=NEEDS_REVIEW&view=needs_review&page=1&limit=20&sortBy=createdAt&sortOrder=desc'
Invoke-RestMethod -Method Get -Uri "$api/workspaces/$workspaceId/messages?$query" -Headers $headers
```

The response includes `data` and `pagination` with `page`, `limit`, `total`, `totalPages`, `hasNextPage`, and `hasPreviousPage`. PostgreSQL `contains` filters are parameterized through Prisma. The inbox uses workspace and common filter/order indexes; substring matching remains a database scan within the workspace because no trigram extension or external search service is required.

Example response:

```json
{
  "data": [
    {
      "id": "message-uuid",
      "source": "EMAIL",
      "type": "TEXT",
      "sender": "customer@example.test",
      "subject": "Invoice question",
      "content": "Please explain this invoice.",
      "externalId": "email-123",
      "status": "NEEDS_REVIEW",
      "classificationConfidence": 0.65,
      "departmentId": "department-uuid",
      "assignedToId": null,
      "receivedAt": "2026-12-22T10:00:00.000Z",
      "createdAt": "2026-12-22T10:00:00.000Z",
      "department": { "id": "department-uuid", "name": "Finance" },
      "assignedTo": null,
      "processing": { "status": "COMPLETED" }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

