export const API_BASE_URL = "http://localhost:4000";
// "mock" = demo data in the browser. "api" = future backend; it never silently falls back to mock data.
export const DATA_MODE = "mock";
// Existing displayed prices (illustrative, unchanged). Limits are not defined yet, so none are invented.
export const PLANS = [
  { id: "starter", name: "Starter", price: 0, features: ["Track debts and due dates", "See your monthly snapshot", "Build a basic repayment plan"] },
  { id: "personal", name: "Personal", price: 1500, features: ["Everything in Starter", "Affordability calculator", "Progress tracking and reminders"] },
  { id: "pro", name: "Pro", price: 3500, features: ["Everything in Personal", "Deeper cash-flow insights", "Multiple plans and goals"] },
  // Business plans (proposed launch prices, configurable). trialDays and userLimit are read by the subscription engine.
  { id: "business_starter_trial", name: "Business Starter", price: 0, trialDays: 14, userLimit: 10, features: ["14-day free trial with full Business Pro access", "Up to 10 authorised users", "Not a permanent free plan"] },
  { id: "business_growth", name: "Business Growth", price: 4500, userLimit: 3, features: ["Dashboard, income/expenses, receivables, payables", "Budgets, goals, profit and loss, reports", "Standard Financial Health Score", "Up to 3 authorised users"] },
  { id: "business_pro", name: "Business Pro", price: 8500, userLimit: 10, features: ["Everything in Business Growth", "Cash-flow forecasting, analytics, debt exposure", "Advanced Financial Health Score", "Team roles and approvals, up to 10 users"] }
];
// Future PHP/MySQL endpoints (documented in docs/API.md). Not implemented: DATA_MODE "mock" never calls them.
export const API_ENDPOINTS = { auth: "/auth", profile: "/profile", workspaces: "/workspaces", debts: "/debts", repayments: "/repayments", incomes: "/incomes", expenses: "/expenses", insights: "/insights", plans: "/subscription/plans", subscription: "/subscription", payments: "/subscription/payments", notifications: "/notifications" };
// Flutterwave checkout configuration (the only place it is defined). TEST public key only: safe for the frontend.
// FLW_SECRET_KEY and FLW_WEBHOOK_SECRET_HASH must exist ONLY on the backend. Never add them to any frontend file.
export const FLW = { PUBLIC_KEY: "FLWPUBK_TEST-ff491a5997a5e29d8da688e639b1b88e-X", MODE: "test", CURRENCY: "NGN", SCRIPT_URL: "https://checkout.flutterwave.com/v3.js" };
// Business Financial Health Score settings (configurable). Indicative management information only: not a credit score.
export const HEALTH = {
  weights: { balance: 20, cashflow: 20, receivables: 15, payables: 10, debt: 15, repayment: 10, trend: 10 },
  labels: { balance: "Income and expense balance", cashflow: "Cash-flow stability", receivables: "Customer receivables", payables: "Supplier payables and obligations", debt: "Debt and repayment exposure", repayment: "Repayment consistency", trend: "Financial performance trend" },
  categories: [[80, "Strong financial position"], [65, "Healthy financial position"], [50, "Needs improvement"], [30, "Financially vulnerable"], [0, "Critical financial warning"]],
  minCoverage: 0.4, provisionalBelow: 0.7, months: 6
};
