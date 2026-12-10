# LEDGA Admin: backend integration guide

1. Set `DATA_SOURCE: "api"` in `js/admin/config.js` and serve the API at `API_BASE_URL` (default `/api/admin`; override with `window.LEDGA_ENV.API_BASE_URL`).
2. Implement the endpoints below. All UI code goes through `js/admin/services.js`; no component changes are needed.
3. Responses: `{ "data": ... }`. Errors: HTTP status plus `{ "message": "..." }`. The client sends cookies (`credentials: include`), so use server sessions with HttpOnly cookies. No secrets belong in the frontend.
4. Replace the demo sign-in (`admin-login.html`) with a real login that sets the session and returns `{ email, name, role }`; `roles.js` then reads it. The server MUST enforce authentication, roles and permissions on every endpoint, because frontend checks are not security.
5. Audit logs: write them on the server, append-only, from the authenticated session. The browser's `auditLogService.record` is demo only.

| Method and path | Params | `data` |
|---|---|---|
| GET /dashboard | days | `{ cards:[[label,value,pct]], analytics, plans:[{id,name,price,subscribers,share,revenue}], activity:[notification], health }` |
| GET /users | q, status, plan | `[{id,name,email,plan,status,joined,lastActive}]` |
| GET /users/:id | | one user |
| PATCH /users/:id/status | body `{status: active or suspended}` | `{id,status}` |
| GET /subscriptions/plans | | `[{id,name,price,description,period,active,subscribers,features}]` |
| PATCH /subscriptions/plans/:id | body partial plan | updated fields |
| GET /subscriptions/history | | `[{userId,kind,change,date}]` |
| GET /transactions | q, status, type, userId | `[{ref,type,userId,amount,status,date}]` |
| GET /analytics | days | `{growth:[{label,total,active}],growthPct,revenue:[{label,value}],usage:[[name,count]],totalUsers,activeUsers,revenueTotal}` |
| GET /notifications | category | `[{id,category,title,body,at,read}]` |
| PATCH /notifications/:id/read, /notifications/read-all | | `{}` |
| GET, POST /audit-logs | q | `[{id,admin,action,target,at,status}]` |
| GET /system-health | | `{checkedAt, services:[[name, "ok" or "degraded" or "down" or "not_connected" or "awaiting_backend"]]}` |
| GET, PATCH /settings | | settings object |
| GET, PATCH /support | q, status | `[{id,subject,category,priority,status,userId,received,details}]` |

Models: see `js/admin/demoData.js` for the field shapes. There is no demo data. In "local" mode the admin reads the shared browser store (`js/platform.js`), which is per browser and must be replaced by the central database.

## Added endpoints for connected data
- GET /payments (q, status): `[{id,userEmail,planId,amount,currency,provider,reference,status,createdAt}]`. Statuses: pending, awaiting_verification, verified, failed, cancelled, refunded. Only the backend may set `verified`, after verifying the reference with the provider (server-side) and/or its webhook. Only `verified` counts as revenue.
- GET /records (q, kind, workspace): `[{id,kind,workspace,owner,title,amount,date}]`
- GET /activity?limit: `[{id,type,actor,text,at}]`
- GET /subscriptions: `[{id,userEmail,planId,status,startedAt,cancelledAt,paymentId}]`; a subscription is created only from a verified payment.
Customer-site writes (register, login, record changes, payment attempts) should POST to the backend; `js/platform.js` is the single place to swap for API calls.

## Individual and business accounts (current contract)
- Users carry `accountType: "individual" | "business"`; business accounts also have `businessName`, `phone`, `industry`. Only fields the customer supplied are stored.
- GET /users?type=individual|business&q&status&plan, GET /users/:id (profile, subscriptions, payments, finance summary, records, events); PATCH /users/:id/status.
- GET /businesses and /businesses/:id may alias the above filtered to business accounts.
- GET /repayments (q, type) returns `{repayments:[...], obligations:[...]}`; GET /records excludes repayments.
- GET /analytics?days&type returns growth series per account type, subscription status counts, payment counts and verified revenue split by account type.
- Subscriptions: `{id,userEmail,accountType,planId,status: pending_payment|active|expired|cancelled,requestedAt,startedAt,history:[{at,event}]}`. A customer plan request creates `pending_payment`; only the backend may set `active`, after a payment is verified server-side.
- Privacy: the backend must scope every customer read to the authenticated customer, enforce business membership roles, and return financial details to admins only if their role allows it (`viewFinancial` in js/admin/roles.js is UI gating only).
- Switching from local storage: replace the functions in `js/platform.js` (register, login, record events, requestPlan, recordAttempt) with API calls and set `DATA_SOURCE: "api"` in js/admin/config.js.

## Central subscription engine (js/subscription/)
- `plans.js`: feature registry (`FEATURES`, each with an id, name, description, `gated`) and cumulative plan structure (`PLAN_DEFS`: own features plus `inherits`). Add a feature or plan there only. Names and prices come from `PLANS` in js/config.js.
- `engine.js`: the single permission service. `check(feature)` is used by every customer page, the router and the data service (`js/api.js`), so the six areas share one permission system. `access(email)`, `requestPlan`, `cancel`, `effectiveStatus`, and admin `updatePlanConfig`.
- Statuses: active, pending_payment, awaiting_verification, expired, cancelled, suspended, payment_failed. Only `active` grants paid features. Expired, cancelled and unpaid subscriptions lock paid features but keep all records.
- Upgrades: payment attempt recorded, current plan stays active, new features unlock only after a verified payment. Downgrades: scheduled for the end of the paid period (`pendingChange`), then a renewal payment is required for the lower plan.
- Feature-to-page mapping lives in `needed()` in js/app.js; features not listed in any plan stay open (Income and Expenses, Business Finance, Settings, Help).
- `SUBSCRIPTION_CONFIG`: `ENFORCEMENT` ("on" or "off") and `TEST_MODE` (TEST-ONLY verification and expiry helpers; payments verified this way carry `test: true` and are excluded from revenue). Turn TEST_MODE off in production.

Admin endpoints for the engine (proposed):
- GET /plans: `[{id,name,price,currency,period,categories,active,features:[featureId]}]`; PATCH /plans/:id body `{active}` or `{categories}` or `{feature:{id,on}}`; every change is logged.
- GET /feature-permissions: `[{id,name,description,gated}]`
- GET /subscriptions?type&plan&status&period: adds `features`, `pendingChange`, `pendingUpgrade`, `cancelAtPeriodEnd`, `expiresAt`.

Backend plan: the server stores subscriptions and plan/feature configuration, verifies payments with the provider (webhook plus server check), computes status and expiry, and returns the account's granted feature list (for example GET /api/me/entitlements). Replace `access()` in engine.js to read that list; `check()` and all pages stay unchanged. The server must also enforce `check()` on every protected API call.

## Flutterwave integration (test mode) and backend requirements
- Frontend: `js/payments/flutterwave.js` launches hosted checkout with the TEST public key from `FLW` in js/config.js (the only place it is defined). Browser callbacks are recorded as `awaiting_verification`, `failed` or `cancelled`. They never activate a paid plan, never count as revenue, and duplicates/late callbacks are ignored.
- Starter is free: it never creates a payment, reference or checkout.
- Backend (not built): configure `FLW_PUBLIC_KEY`, `FLW_SECRET_KEY` and `FLW_WEBHOOK_SECRET_HASH` as server-side environment variables only.
  1. POST /payments/initiate `{planId}`: server picks account type, amount and currency from its own plan table, creates a unique `tx_ref`, stores a pending payment, returns the checkout reference/link.
  2. Webhook POST /payments/webhook: verify the `verif-hash` header against `FLW_WEBHOOK_SECRET_HASH`; ignore events already processed (idempotency by transaction id and tx_ref).
  3. Verify directly with Flutterwave (GET /v3/transactions/:id/verify using the secret key): require status `successful`, matching `tx_ref`, amount at least the expected amount, matching currency and the right account.
  4. Only then mark the payment `verified` and activate or renew the subscription; set `expiresAt`, record the history entry, and return the new entitlements.
  5. Expiry, renewal reminders and downgrades at period end run on the server.
- Replace `testVerify` and TEST_MODE: set `SUBSCRIPTION_CONFIG.TEST_MODE` to false in production.

## Business plans, trial, Financial Health and team (frontend implementation and backend contract)
- Plans (js/config.js `PLANS`, js/subscription/plans.js `PLAN_DEFS`): `business_starter_trial` (14-day trial, Business Pro access, 10 users, price 0, temporary), `business_growth` (₦4,500, 3 users), `business_pro` (₦8,500, 10 users). Prices, `trialDays` and `userLimit` are configurable there and by admin overrides (`planConfig`, audited). Individual plan prices are untouched.
- Trial: starts only when the business activates it (`startTrial`), records exact start/expiry, status `trial` then `trial_expired`. Eligibility is one trial per business (`users[].trialStartedAt`). Frontend checks are for demonstration: the backend must enforce eligibility, expiry and no auto-charge. After expiry paid Business features lock; all records, reports, receivables, payables and score history stay.
- Reminders (7, 3, 1 days, expiry) are created when the app is opened (`checkTrialReminders`); this is NOT reliable. The backend must schedule and send them (email/push/SMS).
- Financial Health (js/business/health.js, weights and categories in `HEALTH` in js/config.js): seven weighted indicators, renormalised over the indicators that have data, `unavailable` below 40% coverage, `provisional` below 70% or under 3 months of data. Duplicate identical records are counted once. Snapshots are stored per business (`healthHistory`). Backend: recompute authoritatively from verified records, retain history, recompute on record changes, keep the model weights configurable. Not a credit score.
- Proposed endpoints: GET /business-health, GET /businesses/:id/health, GET /businesses/:id/health/history, GET/PATCH /plans/:id (price, trialDays, userLimit), POST /businesses/:id/trial, GET/POST/PATCH/DELETE /businesses/:id/team, GET /entitlements (granted feature ids and limits).
- Team: invitations are records only. The backend must send invitations, authenticate members, enforce roles and user limits, and isolate each business's data.
- Not implemented (registered in the feature list only): approval workflows, priority support routing.
