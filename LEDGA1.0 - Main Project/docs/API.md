# LEDGA future API (not implemented)

All requests: JSON, header `X-Workspace: personal|business`, responses `{ "data": ... }`; errors `{ "message": "..." }` with HTTP status. Client: `js/http.js`; endpoint list: `API_ENDPOINTS` in `js/config.js`. Personal and business records are always separated by workspace.

| Area | Endpoints |
|---|---|
| Auth | POST /auth/signup, /auth/login, /auth/logout |
| Profile | GET/PUT /profile |
| Workspaces | GET /workspaces, POST /workspaces (business) |
| Debts | GET/POST /debts, PUT/DELETE /debts/:id |
| Repayments | GET/POST /repayments, PUT/DELETE /repayments/:id (server adjusts the debt balance) |
| Income | GET/POST /incomes, PUT/DELETE /incomes/:id |
| Expenses | GET/POST /expenses, PUT/DELETE /expenses/:id |
| Insights | GET /insights/monthly?months=6 |
| Plans | GET /subscription/plans |
| Subscription | GET /subscription, POST /subscription (create/upgrade/downgrade), POST /subscription/cancel |
| Payments | GET /subscription/payments, POST /subscription/payments/verify |
| Notifications | GET /notifications, POST /notifications/read |

Record shapes (current mock fields):
- debt `{id, lender, balance, monthlyPayment, dueDate, interestRate?, originalAmount?}`
- repayment `{id, debtId, debtName, amount, date, note?}`
- income `{id, source, amount, frequency, nextDate, category?, date?}`
- expense `{id, name, amount, frequency, dueDate, category?, date?}`
- subscription `{plan, status, startDate, nextRenewal, cancelRequested}`
- payment `{id, date, description, amount, status: paid|failed|cancelled|renewal}`

Still backend work: authentication, billing and payment verification, plan-based access control, recurring billing.
