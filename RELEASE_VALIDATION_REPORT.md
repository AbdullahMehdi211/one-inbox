# One Inbox release validation

Date: 2026-12-24  
Recommendation: **Hold release pending authorization validation and a representative latency soak.**

## Follow-up validation

| Check | Result | Evidence |
|---|---|---|
| Ollama timing | PASS | Two real diagnostic requests took 33,958 ms and 9,377 ms. The first reported 8,397 ms loading, 14,174 ms prompt evaluation and 11,325 ms generation. The warm request reported 12 ms loading and 9,156 ms generation. |
| Configurable timeout | PASS | `OLLAMA_TIMEOUT_MS` defaults to 120,000 ms and accepts 1,000–600,000 ms. Both production services receive the setting. Timeout during response reading is retryable. |
| Timeout and recovery tests | PASS | Provider, worker and processing settings suites passed 11 tests; bounded timeout validation passed 1 test. |
| Live classification after change | PASS | Seven real Ollama cases passed in 86.5 seconds. Individual requests took 8,544–15,545 ms. |
| Failed job and manual retry | PASS | A newly created validation job failed with a real local connection error, reached FAILED, and the retry endpoint returned PENDING with attempt count 0. The scoped worker then used real qwen2.5:7b inference and persisted Finance, confidence 1.0 and a reason. Job completed in 8,256 ms of provider time. |
| Workspace authorization regression | NOT TESTED | Cross-workspace authorization testing was not performed. Independent validation remains required. |
| Production builds | PASS | Backend and frontend `npm run build` exited 0. |

The retry exercise used the actual worker, job service and provider with claim SQL restricted to the newly created validation job. Only that job's attempt limit was set to one to reach FAILED promptly. The failure used an unavailable local endpoint for the test worker; the retry used the real configured model. Validation workspace `b6a224b7-ae1f-4e30-9ebc-6cb34060b2f4` and its test message remain. No database reset or deletion was performed.

Successful timing logs now include model load, prompt evaluation and generation durations when Ollama supplies them. A timeout alone cannot determine which phase stalled. The 120-second default has not been validated under sustained load. Restart the API and worker with the updated build and configuration to apply it.

## Assignment and limited load follow-up

| Check | Result | Evidence |
|---|---|---|
| Assignment and reassignment | PASS | PATCH assignment returned the owner, then the workspace member, as assignee. The final persisted message retained the member. |
| Activity history | PASS | GET activities returned ASSIGNED and REASSIGNED with the previous and new assignee IDs. |
| Permission restrictions | NOT TESTED | Unauthorized assignment was not tested. This remains an independent validation requirement. |
| Limited real-model workload | PASS | Five messages, one scoped worker, real qwen2.5:7b. All five jobs completed on attempt 1 with persisted confidence and reasons. |
| Record reconciliation | PASS | Five submitted message IDs matched five messages and five completed jobs. Zero missing, failed or pending jobs. |

The run took 117,243 ms from worker start through reconciliation, or 2.56 completed messages per minute. Mean successful processing time was 23,402 ms, measured from job processing start to completion. Retry attempts were 0. Provider request times ranged from 14,136 to 51,189 ms. The first request included about 8,907 ms of model loading.

This was a limited sequential workload, using the real worker and provider with claim SQL scoped to the new validation workspace. It does not establish sustained production throughput, concurrent-worker performance or long-duration reliability. Release remains **HOLD** pending authorization validation and a representative longer soak.

### Records created by this run

- Workspace `61bee72d-0039-44b7-a602-83843f472362`, named `release-load-b4e43b30`.
- Users `8c9d765d-6f1a-402a-833b-75ddd51d6fae` and `06294d54-21a9-47e0-80da-58db3e56990a`.
- Memberships `e0213888-e11e-49c5-a7ac-0411a820c738` and `1de392ef-9171-4696-be08-29a7487e1546`.
- Departments `f514a4a7-3099-414a-9fde-9c95c662ee4a`, `b2a16fac-05a5-4d1f-bd5e-a38e0f6b2bfc`, `1c3a2496-7868-46e9-b83f-e2a1f786603f`, `7ff62ec7-30ea-4ec9-afc1-682b6a6213b8`, `8a21cdda-371d-44f1-90b7-a4fd38d44533`, `7b190097-8907-4035-957c-58aef2b8b285`.

| Message ID | Job ID |
|---|---|
| `fe330c8c-f357-4c80-9f13-c60d0c1bce5c` | `86dfc1dd-e01a-42f4-a7ea-f2a520c8e25d` |
| `9056fe6c-1557-454d-9da9-b9a1edbf2616` | `9fb2c4a1-4cb2-4b53-937e-4aac700c94ce` |
| `5e0b5ffd-2ff1-4718-a5c8-091f815932f7` | `0b55f53d-d268-4d73-8ae9-ef8f88ffd539` |
| `b5af58cd-9c8f-42eb-9cf9-d8f0eff559fb` | `62660972-a1e9-4125-ac60-121558a704e6` |
| `fca3cb68-f846-476b-a28f-e1bf34182346` | `3041235e-be2b-4573-9de3-ab3263d7518f` |

Activity IDs

- CREATED `fcc5001e-2233-4c19-8e92-5a574683544a`, `99bc349e-4150-4ffc-8bd5-c65c12aa4a91`, `42ac95ee-e37e-40a5-8626-a284c41d21c9`, `bed68d58-e19a-45ad-9881-9f3d34a06fda`, `813c696c-a72d-463c-a76f-813d26524d01`.
- CLASSIFIED `d37ae333-d411-462a-b612-5686469b9660`, `b5d1f952-75a1-497f-a781-6310655b898c`, `04fadfc9-d08a-4378-9704-d04c815ce43f`, `f7ae69a8-b0df-49a4-8703-baee1ae7a1a1`, `48c0b353-9028-49d6-a482-47cee1c98dd4`.
- ASSIGNED `bd2c52e6-28a2-4edb-bb60-7e1f5fb62726`; REASSIGNED `9c6ed0a6-12fa-4166-9dc0-c17d2a2ad0df`.

All validation records were retained. No existing user data was deleted.

## Previous release validation

## Environment and scope

Local PostgreSQL on port 5433, NestJS on 4000, Next.js on 3000 and Ollama on 11434. Ollama reported version 0.40.25 with `qwen2.5:7b` installed. The production worker was started for this run and stopped afterward. The existing API and frontend were left running.

Live functional checks used uniquely named local validation accounts, workspaces and messages. No mock classification was used for live checks. No database reset, schema change, authentication change or JWT change was made.

## Results

| Test case | Expected result | Actual result | Result | Evidence |
|---|---|---|---|---|
| Login and workspace loading | Login succeeds and workspace appears | API and browser login succeeded | PASS | Browser loaded dashboard at localhost:3000 |
| WhatsApp ingestion | Message accepted | RECEIVED | PASS | `d4766450` |
| Email ingestion | Message accepted | RECEIVED | PASS | `59fd7886` |
| SMS ingestion | Message accepted | RECEIVED | PASS | `6e07cf48` |
| API ingestion | Message accepted | RECEIVED | PASS | `5f62c1ac`, `f7f555dc` |
| Web upload ingestion | Message accepted | RECEIVED | PASS | `46e9e1ba` |
| Database and job creation | Each message has a persisted job | Seven messages and seven jobs found | PASS | Scoped Prisma read in validation workspace |
| Background processing | Jobs complete with real inference | All seven completed, some after retries | PASS | Worker logs and final database read |
| Sales quotation | Sales | Sales, confidence 1.0 | PASS | `d4766450`, attempt 3 |
| Invoice and receipt | Finance | Finance, confidence 1.0 | PASS | `59fd7886`, attempt 1 |
| Overdue installment | Recovery | Recovery before staff correction, confidence 1.0 | PASS | `6e07cf48`, classification activity |
| Customer complaint | Customer Service & Complaints | Correct department, confidence 1.0 | PASS | `5f62c1ac`, attempt 3 |
| Marketing campaign | Marketing & Leads | Correct department, confidence 1.0 | PASS | `46e9e1ba`, attempt 3 |
| Property transfer | File Transfer & Possession | Correct department, confidence 1.0 | PASS | `f7f555dc`, attempt 4 |
| Ambiguous request | NEEDS_REVIEW | NEEDS_REVIEW, confidence 0.8, uncertainty explained | PASS | `641e1751`, attempt 5 |
| Confidence and explanation | Persisted for completed classifications | All seven had numeric confidence and nonempty reasons | PASS | Scoped database read and CLASSIFIED activity metadata |
| Automatic frontend refresh | Open details update after background completion | Add Message opened details; classification, confidence and explanation appeared without manual refresh | PASS | Live Playwright browser run, workspace `fd5a6002` |
| Staff confirmation | CONFIRMED, original department retained | CONFIRMED | PASS | `59fd7886` API response; separate browser confirmation also passed |
| Staff correction | CONFIRMED with selected department | Recovery changed to Customer Service & Complaints | PASS | `6e07cf48` response and database read |
| Attachment lifecycle | Uploaded content downloads intact and can be deleted | Text attachment matched byte-for-byte and was deleted | PASS | Attachment `cdadbab4` |
| Automatic retry | Transient provider failures retry | Several jobs retried and completed | PASS | `classification_unavailable` worker logs; attempt counts 2–5 |
| Terminal failure and manual retry | FAILED job can be requeued | No validation job reached FAILED | NOT TESTED | No service interruption or direct job-state manipulation performed |
| Workspace isolation and authorization | Access restricted to intended workspace | Not exercised in this run | NOT TESTED | No authorization testing performed |
| Timely classification | Routine requests complete within provider timeout | Repeated 15-second provider timeouts; ambiguous case needed five attempts | FAIL | Worker logs and persisted attempt counts |

The first browser check opened the dashboard before API-only submissions and did not refresh an idle inbox. The separate Add Message browser run verified the intended active-processing refresh path. The first 240-second observation window ended with several jobs still retrying; the final results above come from a later database read after completion.

## Build and automated checks

| Test case | Expected result | Actual result | Result | Evidence |
|---|---|---|---|---|
| Backend production build | Successful build | `npm run build` succeeded | PASS | Nest build exit 0 |
| Frontend production build | Successful build | `npm run build` succeeded | PASS | Next.js build exit 0 |
| Frontend ESLint | No errors | `npm run lint` succeeded | PASS | Exit 0 |
| Frontend TypeScript | No type errors | `npx tsc --noEmit --incremental false` succeeded | PASS | Exit 0 |
| Backend functional unit tests | Selected suites pass | 43 passed, 13 skipped by name filter | PASS | Four ingestion/settings/query suites and focused review/queue tests |
| Full backend suite | All suites executed | Only focused functional tests executed | NOT TESTED | Security-focused tests and live opt-in suite were not run |
| Browser integration | Real UI submission, refresh and confirmation | Custom Playwright run passed | PASS | Live Chrome with real API, worker, database and Ollama |
| Full existing Playwright suite | Entire suite passes | Not run | NOT TESTED | Live functional browser check run separately |

## Known limitations and remaining blockers

- The provider has a fixed 15-second timeout. Several real requests timed out repeatedly. Completion took minutes and the ambiguous message needed five attempts. Validate a suitable timeout and operational latency before release.
- Terminal FAILED-job handling and the manual retry endpoint remain unverified in the live environment. Queue retry behavior was observed with genuine provider unavailability.
- Workspace isolation and authorization remain unverified in this run.
- Six clear examples and one ambiguous example are a small accuracy sample. Confidence values of 1.0 are model-reported and do not establish calibration.
- The worker also encountered one previously queued job outside the validation workspace and processed it normally. It was not deleted or manually changed.

## Data handling

Validation workspaces were `5a71626a-fd4f-4319-b446-18fcc3711f09` and `fd5a6002-8584-414c-bc7f-ed33fe928c39`. A separate browser setup attempt created workspace `6c623394-43f1-4668-a2e1-1f34e4c0c30d` before its locator failed. Test records remain because the application exposes no workspace or message deletion route. Only the attachment created by this run was deleted through the application. No broad cleanup was performed.

## Release recommendation

Hold release until provider latency is addressed, terminal failure and manual retry are validated, and workspace authorization receives its own validation. Functional ingestion, eventual classification, review, attachments and the active-processing browser refresh succeeded in this local run.
