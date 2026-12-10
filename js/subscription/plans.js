// Central feature registry and plan permission structure. Add features here; no page needs rewriting.
// gated:false features are not part of any plan definition, so they stay available to every account.
export const FEATURES = {
  debt_tracking: { name: "Debt tracking", description: "Record debts and keep their balances up to date.", gated: true },
  due_date_tracking: { name: "Due-date tracking", description: "See upcoming due dates and your payment list.", gated: true },
  monthly_snapshot: { name: "Monthly financial snapshot", description: "A monthly overview of your income, expenses and debt.", gated: true },
  basic_repayment_plan: { name: "Basic repayment plan", description: "Build a repayment plan for your debts.", gated: true },
  affordability_calculator: { name: "Affordability calculator", description: "Check what repayment you can afford.", gated: true },
  progress_tracking: { name: "Progress tracking", description: "Track how much you have repaid over time.", gated: true },
  reminders: { name: "Reminders", description: "Reminders for payments that are due or overdue.", gated: true },
  advanced_cashflow_insights: { name: "Deeper cash-flow insights", description: "Trends, monthly reports and spending breakdowns.", gated: true },
  multiple_plans: { name: "Multiple repayment plans", description: "Compare and switch between repayment strategies.", gated: true },
  multiple_goals: { name: "Multiple goals", description: "Work toward more than one financial goal.", gated: true },
  // Business features (account category "business"). Individual accounts never receive these.
  business_dashboard: { name: "Business financial dashboard", description: "Overview of income, expenses, receivables, payables and cash flow.", gated: true },
  business_income_expense: { name: "Business income and expenses", description: "Record and categorise business income and expenses.", gated: true },
  business_receivables: { name: "Customer receivables", description: "Track customers who owe the business money, with partial payments.", gated: true },
  business_payables: { name: "Supplier payables", description: "Track supplier obligations and other business debts.", gated: true },
  business_repayment_planner: { name: "Repayment schedules and reminders", description: "Debts, repayment schedules, due dates and reminders.", gated: true },
  business_cashflow_monitoring: { name: "Cash-flow monitoring", description: "Monitor money in and out over time.", gated: true },
  business_cashflow_forecasting: { name: "Cash-flow forecasting", description: "Project cash flow from recorded history.", gated: true },
  business_budgets: { name: "Business budgets", description: "Set and monitor spending budgets.", gated: true },
  business_multiple_budgets_goals: { name: "Multiple budgets and goals", description: "Run more than one budget and goal at a time.", gated: true },
  business_financial_goals: { name: "Financial goals", description: "Set and track business financial goals.", gated: true },
  business_profit_loss: { name: "Profit and loss summaries", description: "Recorded income against expenses by period.", gated: true },
  business_financial_reports: { name: "Downloadable financial reports", description: "Download financial summaries.", gated: true },
  business_financial_analytics: { name: "Advanced financial analytics", description: "Period comparisons, category analysis and trends.", gated: true },
  business_debt_exposure: { name: "Debt exposure and repayment analysis", description: "How much debt the business carries and how it is being repaid.", gated: true },
  business_team_management: { name: "Team management", description: "Invite authorised users to your business.", gated: true },
  business_role_permissions: { name: "Role-based access", description: "Assign roles to team members.", gated: true },
  business_approval_workflows: { name: "Approval workflows", description: "Approvals for selected financial activities.", gated: true },
  business_priority_support: { name: "Priority support", description: "Faster support for your business.", gated: true },
  business_financial_health_score: { name: "Business Financial Health Score", description: "A 0 to 100 score from your recorded finances.", gated: true },
  business_financial_health_history: { name: "Financial Health score history", description: "How your score has moved over time.", gated: true },
  business_financial_health_insights: { name: "Financial Health insights", description: "Insights and recommendations from your records.", gated: true },
  business_advanced_health_analytics: { name: "Advanced Financial Health analysis", description: "Detailed indicator breakdown and historical comparisons.", gated: true }
};
// Individual-area features map to business equivalents when the account is a business, so every page uses the same central check().
export const BUSINESS_EQUIVALENT = { debt_tracking: "business_repayment_planner", due_date_tracking: "business_repayment_planner", basic_repayment_plan: "business_repayment_planner", progress_tracking: "business_repayment_planner", reminders: "business_repayment_planner", multiple_plans: "business_repayment_planner", monthly_snapshot: "business_dashboard", affordability_calculator: "business_cashflow_monitoring", advanced_cashflow_insights: "business_financial_analytics", multiple_goals: "business_financial_goals" };
// Each plan belongs to ONE account category ("individual" or "business"). No business plans are defined yet: to add one, add an entry here
// with category "business" and a matching entry in PLANS (js/config.js). Nothing is invented for business accounts.
// Cumulative plans: each plan lists only its own features and inherits from the plan named in `inherits`.
// Names and prices come from the existing PLANS in js/config.js (unchanged).
export const PLAN_DEFS = {
  starter: { category: "individual", inherits: null, own: ["debt_tracking", "due_date_tracking", "monthly_snapshot", "basic_repayment_plan"] },
  personal: { category: "individual", inherits: "starter", own: ["affordability_calculator", "progress_tracking", "reminders"] },
  pro: { category: "individual", inherits: "personal", own: ["advanced_cashflow_insights", "multiple_plans", "multiple_goals"] },
  // Business plans. The trial grants every business feature for trialDays; it is temporary and never counted as revenue.
  business_starter_trial: { category: "business", trial: true, inherits: null, own: ["business_dashboard", "business_income_expense", "business_receivables", "business_payables", "business_repayment_planner", "business_cashflow_monitoring", "business_cashflow_forecasting", "business_budgets", "business_multiple_budgets_goals", "business_financial_goals", "business_profit_loss", "business_financial_reports", "business_financial_analytics", "business_debt_exposure", "business_team_management", "business_role_permissions", "business_approval_workflows", "business_priority_support", "business_financial_health_score", "business_financial_health_history", "business_financial_health_insights", "business_advanced_health_analytics"] },
  business_growth: { category: "business", inherits: null, own: ["business_dashboard", "business_income_expense", "business_receivables", "business_payables", "business_repayment_planner", "business_cashflow_monitoring", "business_budgets", "business_financial_goals", "business_profit_loss", "business_financial_reports", "business_team_management", "business_financial_health_score", "business_financial_health_history", "business_financial_health_insights"] },
  business_pro: { category: "business", inherits: "business_growth", own: ["business_cashflow_forecasting", "business_multiple_budgets_goals", "business_financial_analytics", "business_debt_exposure", "business_role_permissions", "business_approval_workflows", "business_priority_support", "business_advanced_health_analytics"] }
};
