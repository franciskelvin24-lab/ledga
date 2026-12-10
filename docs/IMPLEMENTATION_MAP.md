# LEDGA 1.0 Implementation Map

## Current architecture

- Static frontend with ES modules.
- `js/platform.js`: shared browser platform store and account/payment state.
- `js/api.js`: development data repository and local mock persistence.
- `js/workspace.js`: Personal/Business context and organisations.
- `js/ledger.js`: central ledger event model.
- `js/reconciliation.js`: statement reconciliation state.
- `js/subscription/engine.js`: central entitlement and plan decisions.
- `js/admin/*`: frontend administration and demo monitoring.
- `js/http.js`: future API transport with no mock fallback.

## Identified issues

- V1 migration classified every mock financial record as test data.
- The migration marker could suppress reruns and hide genuine migrated records.
- Financial calculations used ordinary JavaScript numbers in critical repayment and reconciliation paths.
- Browser document handling did not yet validate, parse and review all requested formats.
- Some modules read browser storage directly instead of using a service boundary.
- CSV parsing did not handle quoted fields or column mapping.
- Excel and OCR processing require browser libraries or backend services and must not be claimed as implemented when absent.

## Execution phases

1. **Migration and storage integrity** - classify records, preserve genuine records, provide reports, make migration reruns idempotent.
2. **Financial core** - standard record metadata, decimal-safe money helpers, shared ledger and correction events.
3. **Personal and Business completion** - complete debt, receivable, payable, forecast and evidence workflows.
4. **Statement processing** - validate files, parse CSV, prepare Excel/PDF/OCR integration, review extracted rows.
5. **Service boundaries** - central repositories/adapters and future API contracts.
6. **Validation** - targeted browser, migration, workspace and financial tests.

## Phase 1 status

- COMPLETED: V1 backup, idempotent reruns, source ledger deduplication, migration metadata and report counts.
- COMPLETED: legacy ambiguous test markers are preserved as `requires_review` rather than silently hidden.
- COMPLETED: genuine/unknown records remain visible and are not forced to test status.
- COMPLETED: settings migration reporting now shows original, migrated, existing, duplicate, failed, quarantined and review counts.

## Security and frontend limitations

- LocalStorage and IndexedDB are development storage, not central databases.
- Frontend role checks and local admin login are not secure authentication or authorization.
- Subscription enforcement is not a secure payment or entitlement boundary.
- Browser callbacks do not verify Flutterwave payments.
- Background notifications, OCR, PDF extraction and secure document storage may require external services or backend support.
