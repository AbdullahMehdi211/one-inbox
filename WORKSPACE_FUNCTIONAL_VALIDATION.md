# Workspace functional validation

## Scope

This report summarizes normal application workflows observed during the previous local release run. No new database operations or browser sessions were performed for this report. PASS means the stated normal workflow was observed, with the evidence type shown. It does not establish cross-workspace isolation.

| Workflow | Expected behavior | Existing implementation | Existing test coverage / evidence | Result |
|---|---|---|---|---|
| Workspace loading | Signed-in user sees their workspace | Dashboard loads workspace list and selects a workspace | Live browser login and workspace loading passed in the release run | PASS |
| Message inbox | Workspace messages appear in the inbox | Dashboard requests the workspace message list | Live Add Message and automatic detail refresh passed | PASS |
| Attachments | A user can upload, download and delete an attachment on their message | Message details expose attachment operations through the API client | Live upload, byte-for-byte download and deletion passed on a validation message | PASS |
| Departments | Workspace department list loads | Dashboard requests departments for the selected workspace | Live classification and correction used the workspace department list | PASS |
| Classification and review | Classification persists a department, confidence and reason; staff can confirm or correct it | Classification service persists results; review service accepts confirmation and correction | Seven live classifications, including one NEEDS_REVIEW, and live confirmation and correction passed. Focused review unit tests passed. | PASS |
| Assignment and reassignment | A message can be assigned or unassigned within its workspace | Message assignment service and dashboard assignment controls exist | Assignment unit tests exist in `messages.service.spec.ts`; assignment was not exercised in the live release run or selected test run | NOT VERIFIED |
| Processing retry | A failed job can be requeued and completed | Processing retry endpoint changes a failed job to pending; worker processes it | Live validation job reached FAILED after a local connection error, returned to PENDING through retry, and completed with real Ollama classification | PASS |
| Operations outside the workspace | Operations on resources outside the selected workspace are denied | No cross-workspace verification performed in this report | Existing tests were not run for this purpose | NOT VERIFIED |

## Relevant files

- Dashboard and API client: `apps/web/src/app/page.tsx`, `apps/web/src/lib/api.ts`
- Message workflows: `apps/api/src/messages/messages.controller.ts`, `apps/api/src/messages/messages.service.ts`
- Attachments: `apps/api/src/messages/attachments/attachments.service.ts`
- Departments: `apps/api/src/departments/departments.service.ts`
- Classification: `apps/api/src/messages/classification/classification.service.ts`, `apps/api/src/messages/classification/ollama-classification.provider.ts`
- Processing: `apps/api/src/messages/processing/processing.controller.ts`, `apps/api/src/messages/processing/processing-jobs.service.ts`
- Existing tests: `apps/api/src/messages/messages.service.spec.ts`, `apps/api/src/messages/processing/processing-jobs.service.spec.ts`, `apps/web/tests/integration.e2e-spec.ts`

## Limitations

The report uses recorded functional evidence from the earlier run. Assignment and cross-workspace behavior remain unverified here. The manual retry check used a worker scoped to the newly created validation job. No application code, authentication configuration or database records were changed to prepare this report.
