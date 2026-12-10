# LEDGA Frontend to Backend Integration Guide

## Current frontend architecture

- `js/api.js` is the development/mock data repository.
- `js/platform.js` holds shared account, subscription, payment, notification and audit state.
- `js/workspace.js` separates Personal and Business ownership contexts.
- `js/ledger.js` records central transaction events.
- `js/reconciliation.js` holds statement comparison results.
- `js/financial.js` provides integer-minor-unit money helpers.
- `js/http.js` provides the future authenticated transport boundary.

Browser storage is suitable for local development only. It is not central storage, offline secure storage or cross-device synchronization.

## Replaceable storage boundary

The future API adapter must implement the same operations as `js/api.js`:

- `getDebts`, `addDebt`, `updateDebt`, `deleteDebt`
- `getIncomes`, `addIncome`, `updateIncome`, `deleteIncome`
- `getExpenses`, `addExpense`, `updateExpense`, `deleteExpense`
- `getRepayments`, `addRepayment`, `updateRepayment`, `deleteRepayment`
- `getReceivables`, `addReceivable`, `updateReceivable`, `deleteReceivable`
- `getPayables`, `addPayable`, `updatePayable`, `deletePayable`
- `getBudgets`, `addBudget`, `updateBudget`, `deleteBudget`
- `getGoals`, `addGoal`, `updateGoal`, `deleteGoal`

UI modules must call these services. They must not read or write `localStorage` directly for financial records.

## Required authentication

The backend must authenticate every request with a server-issued session or token. User identity and workspace membership must be verified server-side. Frontend `solva.session`, account type and role values are development labels only.

Required ownership checks:

- A user may access only authorised Personal records.
- A Business member may access only organisations for which the backend authorises the role.
- Admin operations require server-side admin authentication and role checks.

## API conventions

- Base URL: `http://localhost:4000` or the deployed API origin.
- Workspace header: `X-Workspace: personal|business`.
- JSON success: `{ "data": ... }`.
- JSON error: `{ "message": "...", "code": "...", "details": [] }`.
- Never accept a workspace ID from the frontend as a substitute for membership authorization.

## Minimum endpoint groups

| Area | Endpoints |
|---|---|
| Authentication | `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout` |
| Profile | `GET /profile`, `PUT /profile` |
| Workspaces | `GET /workspaces`, `POST /workspaces`, `GET/PUT /workspaces/:id` |
| Debts | `GET/POST /debts`, `GET/PUT/DELETE /debts/:id` |
| Repayments | `GET/POST /repayments`, `GET/PUT/DELETE /repayments/:id` |
| Income | `GET/POST /incomes`, `GET/PUT/DELETE /incomes/:id` |
| Expenses | `GET/POST /expenses`, `GET/PUT/DELETE /incomes/:id` |
| Receivables | `GET/POST /receivables`, `GET/PUT/DELETE /receivables/:id` |
| Payables | `GET/POST /payables`, `GET/PUT/DELETE /payables/:id` |
| Statements | `POST /statements/upload`, `GET /statements/:id`, `POST /statements/:id/review` |
| Reconciliation | `POST /reconciliation/compare`, `POST /reconciliation/:id/approve`, `POST /reconciliation/:id/reject` |
| Ledger | `GET /ledger`, `POST /ledger/corrections`, `POST /ledger/reversals` |
| Subscriptions | `GET /subscription/plans`, `GET /subscription`, `POST /subscription/change`, `POST /subscription/cancel` |
| Payments | `POST /subscription/payments/initiate`, `POST /subscription/payments/verify`, `GET /subscription/payments` |
| Documents | `POST /documents`, `GET /documents/:id`, `DELETE /documents/:id` |
| Notifications | `GET /notifications`, `POST /notifications/read` |
| Teams | `GET /teams`, `POST /teams/invitations`, `PUT /teams/members/:id`, `DELETE /teams/members/:id` |
| Administration | `GET /admin/dashboard`, `GET/PUT /admin/users/:id`, `GET /admin/migrations`, `GET /admin/audit` |

## Financial record model

Every record should expose:

- `id`, `ownerId`, `workspaceId`, `recordType`
- `amount`, `currency`, `transactionDate`, `createdAt`
- `sourceModule`, `status`, `supportingEvidenceReference`
- `isTestData`, `migrationStatus`, `migrationSource`, `migrationSourceId`
- `migrationBatchId`, `migrationWarnings`, `auditMetadata`

The backend should store monetary values as integer minor units or an equivalent decimal-safe representation. Every ledger correction must create a reversal or adjustment record and preserve the original transaction.

## Payment verification

Never activate a paid subscription from frontend callback data. The backend must:

1. Generate the payment reference and expected amount.
2. Confirm the callback or webhook with Flutterwave.
3. Validate status, currency, amount and reference.
4. Store the verified transaction idempotently.
5. Activate or renew the subscription only after server verification.
6. Keep callback-only outcomes as pending or unverified.

Secret Flutterwave keys must remain on the backend.

## Documents and extraction

Documents must use authenticated object storage or a backend document service. Store document metadata and authorization separately from unrestricted browser storage.

PDF text extraction, OCR and XLS/XLSX parsing may run on the backend. Extracted rows must remain imported/provisional until a customer approves them.

## Migration

Future imports must:

- Preserve stable record IDs.
- Detect duplicate source IDs and destination records.
- Validate owner/workspace ownership.
- Separate test/demonstration records.
- Quarantine malformed records.
- Produce original, migrated, duplicate, failed and review counts.
- Never overwrite existing destination records without explicit comparison and approval.
