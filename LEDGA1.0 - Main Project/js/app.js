import { PLANS, DATA_MODE, API_BASE_URL } from "./config.js";
import { protectPage } from "./auth.js";
import { getDebts, getIncomes, getExpenses, getPayments, getRepayments, addRepayment, addDebt, addIncome, addExpense, resetMockData } from "./api.js";
import { initializeRecordsPage } from "./records.js";
import { read as platformRead, updateUser, registerUser, sessionEmail, saveScenario, scenariosForActiveWorkspace, submitSupportRequest } from "./platform.js";
import { evidenceVault } from "./evidence-vault.js";
import { startCheckout } from "./payments/flutterwave.js";
import { rawRecords } from "./platform.js";
import { summary as bizSummary, forecast as bizForecast, toCsv, monthly as bizMonthly, sum as bsum, open as bizOpen } from "./business/finance.js";
import { calcHealth, saveSnapshot, history as healthHistory } from "./business/health.js";
import { members as teamMembers, invite as teamInvite, setRole as teamSetRole, remove as teamRemove, TEAM_ROLES } from "./business/team.js";
import { check, access, plans as allPlans, getPlan, categoryOf, activeWorkspaceCategory, trialInfo, checkTrialReminders, userLimit, requestPlan, startTrial, recordCheckoutResult, ensureStarter, cancel as cancelSub, testVerify, testSetExpiry, effectiveStatus, SUBSCRIPTION_CONFIG } from "./subscription/engine.js";
import { FEATURES } from "./subscription/plans.js";
import { WORKSPACES, enabledWorkspaces, enableBusiness, getWorkspace, setWorkspace, inWorkspace, createOrganisation, organisationsFor, getActiveOrganisation } from "./workspace.js";
import { ledgerEntries } from "./ledger.js";
import { statements as reconciliationStatements, addStatement, updateStatementReview, approveStatementReview, compareStatementRows, reconcileStatement } from "./reconciliation.js";
import { runAutomaticMigration } from "./migration.js";

document.documentElement.dataset.apiBaseUrl = API_BASE_URL;
const migrationResult = runAutomaticMigration();
if (migrationResult.ok) localStorage.setItem("ledga.lastMigrationReport", JSON.stringify(migrationResult));
const fmt = (n) => `₦${Number(n).toLocaleString("en-NG")}`;
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const I = { dashboard: "M3 11l9-8 9 8v9H3z", loans: "M4 5h16v14H4zM8 9h8M8 13h5", repayments: "M5 12h14M13 6l6 6-6 6", cashflow: "M4 7h16v10H4zM12 10v4", ledger: "M5 3h14v18H5zM8 7h8M8 11h8M8 15h5", statements: "M6 3h12v18H6zM9 7h6M9 11h6M9 15h4", evidence: "M6 3h12v18H6zM9 7h6M9 11h6M9 15h4", insights: "M4 19V5M4 19h16M8 16v-4M12 16V8M16 16v-7", business: "M4 8h16v11H4zM9 8V5h6v3", subscription: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z", notifications: "M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 21h4", settings: "M12 8a4 4 0 100 8 4 4 0 000-8z", help: "M9 9a3 3 0 116 0c0 2-3 2-3 4M12 17v.5", logout: "M10 5H5v14h5M14 8l4 4-4 4M18 12H9", more: "M5 12h.01M12 12h.01M19 12h.01", wallet: "M4 7h14a2 2 0 012 2v9H4zM4 7l12-3v3M15 13h3", card: "M3 6h18v12H3zM3 10h18", bag: "M7 8h10l1 12H6zM9 8a3 3 0 016 0M12 11v5", receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6", bank: "M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18", bolt: "M13 3L5 14h6l-1 7 8-11h-6z", calc: "M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01", plus: "M12 5v14M5 12h14", target: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z", chev: "M6 9l6 6 6-6" };
const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const MAIN = [["dashboard", "Dashboard"], ["loans", "My Loans & Debts"], ["repayments", "Repayment Planner"], ["cashflow", "Income & Expenses"], ["ledger", "Financial Ledger"], ["statements", "Statements"], ["evidence", "Evidence Vault"], ["insights", "Financial Insights"], ["business", "Business Finance"]];
const SUPPORT = [["subscription", "Plans & Billing"], ["notifications", "Notifications"], ["settings", "Settings"], ["help", "Help & Support"]];
const who = () => { let u = {}; try { u = JSON.parse(localStorage.getItem("solva.session"))?.user || {}; } catch { /* no session */ } const name = u.name || (u.email || "User").split("@")[0]; const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  return { name: cap(name), first: cap(name.split(" ")[0]), email: u.email || "", ini: name.slice(0, 1).toUpperCase() }; };
const readIds = () => { try { return JSON.parse(localStorage.getItem("solva.notifRead")) || []; } catch { return []; } };
const alertsOf = (p) => p.filter((x) => x.date <= iso(7)).map((x) => ({ ...x, key: `${x.id}|${x.date}` }));
const MOBILE_MAIN = [["dashboard", "Dashboard"], ["loans", "Loans"], ["repayments", "Repay"], ["cashflow", "Cash flow"]];
const MOBILE_SECONDARY = MAIN.filter(([id]) => !MOBILE_MAIN.some(([primary]) => primary === id));
const iso = (days = 0) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const sum = (a, k) => a.reduce((s, x) => s + Number(x[k] || 0), 0);
const ymOf = (d) => d.toISOString().slice(0, 7);
const lastMonths = (n = 6) => Array.from({ length: n }, (_, k) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - k)); return ymOf(d); });
const mDiff = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));
// How many times a record falls in month ym. Undated records count in the current month only.
const times = (r, ym) => { const s = r.date?.slice(0, 7); if (!s) return ym === ymOf(new Date()) ? 1 : 0; const n = mDiff(s, ym); if (n < 0) return 0; const f = r.frequency; return f === "Monthly" ? 1 : f === "Weekly" ? 4 : f === "Biweekly" ? 2 : f === "Quarterly" ? (n % 3 ? 0 : 1) : f === "Annual" ? (n % 12 ? 0 : 1) : n ? 0 : 1; };
const series = (s) => lastMonths().map((ym) => ({ ym, income: s.i.reduce((t, x) => t + x.amount * times(x, ym), 0), exp: s.e.reduce((t, x) => t + x.amount * times(x, ym), 0) }));
const chart = (rows) => {
  const W = 600, H = 220, L = 48, mx = Math.max(...rows.flatMap((r) => [r.income, r.exp]), 1), x = (k) => L + k * ((W - L - 12) / (rows.length - 1)), y = (v) => H - 28 - (v / mx) * (H - 40);
  const line = (key, c) => `<polyline fill="none" stroke="${c}" stroke-width="3" points="${rows.map((r, k) => `${x(k)},${y(r[key])}`).join(" ")}"/>${rows.map((r, k) => `<circle cx="${x(k)}" cy="${y(r[key])}" r="4" fill="${c}"/>`).join("")}`;
  const area = (key, c) => `<polygon fill="${c}" opacity=".1" points="${x(0)},${y(0)} ${rows.map((r, k) => `${x(k)},${y(r[key])}`).join(" ")} ${x(rows.length - 1)},${y(0)}"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Income and expenses, last 6 months" style="width:100%;height:auto"><g stroke="#E4EAF0">${[0, .5, 1].map((t) => `<line x1="${L}" x2="${W - 12}" y1="${y(mx * t)}" y2="${y(mx * t)}"/>`).join("")}</g><g font-size="11" fill="#687589">${[0, .5, 1].map((t) => `<text x="2" y="${y(mx * t) + 4}">₦${Math.round((mx * t) / 1000)}k</text>`).join("")}${rows.map((r, k) => `<text x="${x(k) - 9}" y="${H - 8}">${new Date(r.ym + "-01").toLocaleString("en", { month: "short" })}</text>`).join("")}</g>${area("income", "#00B86B")}${area("exp", "#071D42")}${line("income", "#00B86B")}${line("exp", "#071D42")}</svg><p class="sub"><span style="color:#00B86B">●</span> Income · <span style="color:#071D42">●</span> Expenses (last 6 months). Records without a date appear in the current month only; add dates to build history.</p>`;
};
const load = async (ws) => {
  const [d, i, e, p, r] = await inWorkspace(ws, () => Promise.all([getDebts(), getIncomes(), getExpenses(), getPayments(), getRepayments()]));
  const genuine = (items) => items.filter((x) => x.testRecord !== true);
  const d0 = genuine(d), i0 = genuine(i), e0 = genuine(e), r0 = genuine(r);
  const mine = d0.filter((x) => x.direction !== "Owed to me"), income = sum(i0, "amount"), exp = sum(e0, "amount"), pay = sum(mine, "monthlyPayment");
  const p0 = genuine(p);
  return { d: d0, i: i0, e: e0, p: p0, r: r0, repaid: sum(r0, "amount"), debt: sum(mine, "balance"), income, exp, pay, bal: income - exp - pay, dti: income ? Math.round((pay / income) * 100) : null, empty: !d0.length && !i0.length && !e0.length };
};
const tile = (label, value, key) => `<article class="summary-tile"><span>${label}</span><strong ${key ? `data-total="${key}"` : ""}>${value}</strong></article>`;
const list = (items, empty) => items.length ? items.map((x) => `<article class="record-card"><div class="record-main"><div><h3>${esc(x.title)}</h3><p>${esc(x.type)}</p></div><strong>${fmt(x.amount)}</strong></div><div class="record-values"><div><span>Date</span><strong>${esc(x.date)}</strong></div></div></article>`).join("") : `<p class="state-message">${empty}</p>`;
const emptyCard = () => `<div class="app-panel"><h2>Start with some records</h2><p class="state-message">Nothing recorded in this ${WORKSPACES[getWorkspace()].toLowerCase()} workspace yet. Add your own records, or load clearly labelled demo records to explore.</p><button class="button" type="button" data-seed>Load demo records</button></div>`;
const demoTag = '<span class="tag">DEMO DATA</span>';

const tabs = (route, sub, list) => `<div class="chips" role="tablist" aria-label="Sections">${list.map(([id, l]) => `<a class="chip" role="tab" href="#/${route}/${id}" aria-pressed="${id === sub}">${l}</a>`).join("")}</div>`;
const showTab = (el, sub) => el.querySelectorAll("[data-tab]").forEach((n) => { n.hidden = n.dataset.tab !== sub; });
// Which subscription feature each customer page needs. Enforced in the router, not just in the menu.
const priceLabel = (n) => (n ? `${fmt(n)}/month` : "Free");
const BIZ_TAB = { overview: "business_dashboard", income: "business_income_expense", expenses: "business_income_expense", receivables: "business_receivables", payables: "business_payables", loans: "business_repayment_planner", repayments: "business_repayment_planner", budgets: "business_budgets", reports: "business_profit_loss", health: "business_financial_health_score", team: "business_team_management" };
const BIZ_ONLY = ["receivables", "payables", "budgets", "reports", "health", "team"];
const needed = (r, sub) => r === "business" ? (activeWorkspaceCategory(sessionEmail()) === "business" ? BIZ_TAB[sub || "overview"] || "business_dashboard" : null) : ({ dashboard: "monthly_snapshot", loans: "debt_tracking", insights: sub === "scenarios" ? null : "advanced_cashflow_insights", notifications: "reminders" }[r] || (r === "repayments" ? ({ schedule: "progress_tracking", history: "debt_tracking" }[sub] || "basic_repayment_plan") : null));
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8 11V8a4 4 0 018 0v3"/></svg>';
const lockMini = (f) => { const c = check(f); if (c.allowed) return ""; const ff = c.feature || f, ti = trialInfo(sessionEmail()); return `<div class="lockbox"><b>${LOCK} ${esc(FEATURES[ff].name)} is locked</b><p>${esc(FEATURES[ff].description)} ${esc(c.reason)} Available on ${esc(c.minPlans.join(" and "))}.</p>${ti.eligible ? `<button class="button" type="button" data-start-trial>Start your ${ti.days}-day free trial</button> ` : ""}<a class="button ${ti.eligible ? "button-secondary" : ""}" href="#/subscription/pick-${c.minPlanId}">Upgrade Plan</a></div>`; };
const lockPanel = (f) => `<h1>${esc(FEATURES[check(f).feature || f].name)}</h1><section class="app-panel">${lockMini(f)}</section>`;
const STATUS = { trial: "Free trial (temporary)", trial_expired: "Trial expired", active: "Active", pending_payment: "Pending payment", awaiting_verification: "Payment awaiting verification", expired: "Expired", cancelled: "Cancelled", suspended: "Suspended", payment_failed: "Payment failed", none: "No subscription" };
const views = {
  async dashboard(el) {
    const s = await load(getWorkspace()), mx = Math.max(s.income, s.exp, s.pay, 1), ws = WORKSPACES[getWorkspace()].toLowerCase();
    const [hl, hc] = !s.income ? ["Add income to see this", "warn"] : s.bal < 0 ? ["Needs attention", "bad"] : s.dti > 40 ? ["Fair", "warn"] : ["Good", "good"];
    const rp = (id) => sum(s.r.filter((x) => x.debtId === id), "amount"), paid = s.d.reduce((t, x) => t + Math.max(rp(x.id), Math.max(0, Number(x.originalAmount || 0) - x.balance)), 0), pct = s.d.length && s.debt + paid ? Math.round((paid / (s.debt + paid)) * 100) : null;
    const m2 = series(s).slice(-2), dl = (k) => { const p = m2[0][k] ? Math.round(((m2[1][k] - m2[0][k]) / m2[0][k]) * 100) : null; return p === null ? "" : `<small class="${(p >= 0) === (k === "income") ? "good" : "bad"}">${p >= 0 ? "↑" : "↓"} ${Math.abs(p)}% vs last month</small>`; };
    const card = (cls, icon, label, v, key, extra = "") => `<article class="stat"><span class="ico ${cls}">${ic(icon)}</span><div><span>${label}</span><strong ${key ? `data-total="${key}"` : ""}>${v}</strong>${extra}</div></article>`;
    const up = s.p.slice(0, 3).map((x) => `<div class="up"><span class="ico ${x.type === "Expense" ? "ic-purple" : "ic-blue"}">${ic(x.type === "Expense" ? "receipt" : "bank")}</span><div><strong>${esc(x.title)}</strong><small>${esc(x.date)}</small></div><b>${fmt(x.amount)}</b></div>`).join("");
    el.innerHTML = `${s.empty ? emptyCard() : ""}<section class="banner"><div><h1>Welcome back, ${esc(who().first)}!</h1><p>Take control of your ${ws} finances with LEDGA</p></div><span class="pill">${ic("target")} Your financial health is <b class="${hc}">${hl}</b></span></section>
      <div class="grid tiles">${card("ic-blue", "wallet", "Available Cash", fmt(s.bal))}${card("ic-orange", "card", "Total Debts", fmt(s.debt), "debt")}${card("ic-green", "bag", "Monthly Income", fmt(s.income), "income", dl("income"))}${card("ic-purple", "receipt", "Monthly Expenses", fmt(s.exp), "expenses", dl("exp"))}<span hidden data-total="payments">${fmt(s.pay)}</span></div>
      <div class="grid two"><section class="app-panel"><h2>${ic("insights")} Financial Overview</h2>${chart(series(s))}</section>
      <section class="app-panel"><h2>${ic("cashflow")} Upcoming Payments <a class="text-link" href="#/repayments">View All →</a></h2>${!check("due_date_tracking").allowed ? lockMini("due_date_tracking") : up || '<p class="state-message">No payments yet. Add a debt or expense with a due date.</p>'}</section>
      <section class="app-panel"><h2>${ic("target")} Debt Reduction Progress</h2>${!check("progress_tracking").allowed ? lockMini("progress_tracking") : pct === null ? '<p class="state-message">Add a debt to track your reduction progress.</p>' : `<div class="ring-row"><div class="ring" style="--p:${pct}%"><b>${pct}%</b></div><div><span class="sub">Total debt</span><strong class="big">${fmt(s.debt)}</strong><span class="sub">Already paid</span><strong class="big good">${fmt(paid)}</strong></div><div class="track"><b>${pct >= 50 ? "You’re on track!" : "Keep going!"}</b><span>Every payment you log brings you closer to being debt free.</span><a href="#/repayments">View Details →</a></div></div>`}</section>
      <section class="app-panel"><h2>${ic("bolt")} Quick Actions</h2><div class="qa"><a href="#/repayments">${ic("calc")}Plan Repayment</a><a href="#/insights">${ic("insights")}Check Insights</a><a href="#/loans">${ic("plus")}Add Record</a><a href="#/business">${ic("business")}Business Finance</a></div></section></div>`;
  },
  async loans(el, sub = "records") {
    const s = await load(getWorkspace()), ws = WORKSPACES[getWorkspace()].toLowerCase(), mine = s.d.filter((x) => x.direction !== "Owed to me"), lent = s.d.filter((x) => x.direction === "Owed to me"), kinds = {};
    s.d.forEach((x) => { const k = x.kind || "Unspecified"; kinds[k] = (kinds[k] || 0) + Number(x.balance); });
    const summary = `<div class="grid tiles">${tile("I owe", fmt(sum(mine, "balance")))}${tile("Owed to me", fmt(sum(lent, "balance")))}${tile("Overdue", s.d.filter((x) => x.dueDate < iso()).length)}${tile("Monthly payments", fmt(s.pay))}</div><section class="app-panel"><h2>By type</h2>${Object.entries(kinds).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><i class="o" style="width:${(v / Math.max(...Object.values(kinds))) * 100}%"></i><b>${fmt(v)}</b></div>`).join("") || '<p class="state-message">Add debts to see a summary.</p>'}</section>`;
    el.innerHTML = `<h1>My Loans & Debts</h1><p class="sub">Money you owe and money owed to you in the ${ws} workspace.</p>${tabs("loans", sub, [["records", "Records"], ["summary", "Summary"]])}${sub === "summary" ? summary : recordsPanel("debts")}`;
    if (sub !== "summary") initializeRecordsPage("debts", el.querySelector("[data-res]"));
  },
  async cashflow(el, sub = "income") {
    const s = sub === "summary" ? await load(getWorkspace()) : null;
    const body = s ? `<div class="grid tiles">${tile("Monthly income", fmt(s.income))}${tile("Monthly expenses", fmt(s.exp))}${tile("Net", fmt(s.income - s.exp))}</div><section class="app-panel"><h2>Trend</h2>${chart(series(s))}</section>` : `<section class="app-panel"><h2>${sub === "expenses" ? "Expenses" : "Income"}</h2>${recordsPanel(sub === "expenses" ? "expenses" : "incomes")}</section>`;
    el.innerHTML = `<h1>Income & Expenses</h1><p class="sub">Money coming in and going out.</p>${tabs("cashflow", sub, [["income", "Income"], ["expenses", "Expenses"], ["summary", "Summary"]])}${body}`;
    el.querySelectorAll("[data-res]").forEach((p) => initializeRecordsPage(p.dataset.res, p));
  },
  async repayments(el, sub = "planner") {
    const s = await load(getWorkspace());
    const sorts = { balanced: (d) => [...d].sort((a, b) => a.dueDate.localeCompare(b.dueDate)), "quick-wins": (d) => [...d].sort((a, b) => a.balance - b.balance), "lower-interest": (d) => [...d].sort((a, b) => (b.interestRate || 0) - (a.interestRate || 0)), custom: (d, t) => [...d].sort((a, b) => (b.id === t) - (a.id === t)) };
    const names = { balanced: "Balanced", "quick-wins": "Quick Wins", "lower-interest": "Lower Interest", custom: "Custom" };
    let mode = "balanced", extra = 0, target = s.d[0]?.id;
    const prog = s.d.map((d) => { const r = sum(s.r.filter((x) => x.debtId === d.id), "amount"), t = r + Number(d.balance); return `<tr><td>${esc(d.lender)}</td><td>${fmt(r)}</td><td>${fmt(d.balance)}</td><td>${t ? Math.round((r / t) * 100) : 0}%</td></tr>`; }).join("");
    el.innerHTML = `<h1>Repayment Planner</h1><p class="sub">Compare strategies. Month estimates ignore interest.</p>${tabs("repayments", sub, [["planner", "Planner"], ["schedule", "Schedule & progress"], ["history", "History"]])}<section class="app-panel" data-tab="planner"><h2>Strategy</h2><div class="chips">${Object.entries(names).map(([k, v]) => `<button class="chip" type="button" data-mode="${k}" aria-pressed="${k === mode}">${v}${k !== "balanced" && !check("multiple_plans").allowed ? " " + LOCK : ""}</button>`).join("")}</div><div data-lock></div><label class="app-form">Extra monthly amount (₦)<input type="number" min="0" step="1000" value="0" data-extra></label><div data-custom></div><div class="tbl" data-plan aria-live="polite"></div></section>
      <div class="grid two" style="margin-top:14px"><section class="app-panel" data-tab="planner"><h2>Affordability calculator</h2><form class="app-form" data-aff><label>Monthly income<input type="number" min="0" value="${s.income}"></label><label>Current obligations<input type="number" min="0" value="${s.pay + s.exp}"></label><label>Proposed new payment<input type="number" min="0" value="0"></label></form><div class="record-values" data-aff-out aria-live="polite"></div></section><section class="app-panel" data-tab="schedule"><h2>Payment calendar and progress</h2><div class="data-list">${list(s.p, "Your calendar is clear.")}</div><div class="tbl"><table><thead><tr><th>Debt</th><th>Repaid</th><th>Balance</th><th>Progress</th></tr></thead><tbody>${prog}</tbody></table></div></section></div><section class="app-panel" data-tab="history" style="margin-top:14px"><h2>Repayment history</h2>${recordsPanel("repayments")}</section>`;
    const draw = () => {
      el.querySelector("[data-custom]").innerHTML = mode === "custom" && s.d.length ? `<label class="app-form">Pay extra toward<select data-target>${s.d.map((d) => `<option value="${esc(d.id)}" ${d.id === target ? "selected" : ""}>${esc(d.lender)}</option>`).join("")}</select></label>` : "";
      el.querySelector("[data-target]")?.addEventListener("change", (e) => { target = e.target.value; draw(); });
      const rows = sorts[mode](s.d, target), noRate = mode === "lower-interest" && !s.d.some((d) => d.interestRate);
      el.querySelector("[data-plan]").innerHTML = !rows.length ? '<p class="state-message">Add a debt to see a repayment plan.</p>' : `${noRate ? '<p class="state-message">No interest rates recorded. Add them to your debts to rank by cost.</p>' : ""}<table><thead><tr><th>#</th><th>Debt</th><th>Payment</th><th>Extra</th><th>Months to clear*</th></tr></thead><tbody>${rows.map((d, n) => { const x = mode === "balanced" ? extra / rows.length : n === 0 ? extra : 0, pay = Number(d.monthlyPayment) + x; return `<tr><td>${n + 1}</td><td>${esc(d.lender)}</td><td>${fmt(d.monthlyPayment)}</td><td>${fmt(Math.round(x))}</td><td>${pay > 0 ? Math.ceil(d.balance / pay) : "—"}</td></tr>`; }).join("")}</tbody></table><p class="sub">*Estimate without interest.</p>`;
    };
    el.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.mode !== "balanced" && !check("multiple_plans").allowed) { el.querySelector("[data-lock]").innerHTML = lockMini("multiple_plans"); return; } el.querySelector("[data-lock]").innerHTML = ""; mode = b.dataset.mode; el.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); }));
    el.querySelector("[data-extra]").addEventListener("input", (e) => { extra = Math.max(0, Number(e.target.value) || 0); draw(); });
    const aff = () => { const [inc, ob, pr] = [...el.querySelectorAll("[data-aff] input")].map((i) => Math.max(0, Number(i.value) || 0)); el.querySelector("[data-aff-out]").innerHTML = [["Cash before", fmt(inc - ob)], ["Cash after", fmt(inc - ob - pr)], ["DTI before", inc ? `${Math.round((ob / inc) * 100)}%` : "—"], ["DTI after", inc ? `${Math.round(((ob + pr) / inc) * 100)}%` : "—"]].map(([l, v]) => `<div><span>${l}</span><strong>${v}</strong></div>`).join(""); };
    el.querySelector("[data-aff]").addEventListener("input", aff); aff(); draw();
    initializeRecordsPage("repayments", el.querySelector('[data-res="repayments"]'));
    if (!check("affordability_calculator").allowed) el.querySelector("[data-aff]").closest("section").innerHTML = `<h2>Affordability calculator</h2>${lockMini("affordability_calculator")}`;
    showTab(el, sub);
  },
  async insights(el, sub = "overview") {
    const s = await load(getWorkspace()), need = (m) => `<p class="state-message">${m}</p>`, top = [...s.e].sort((a, b) => b.amount - a.amount)[0], late = s.p.filter((p) => p.date < iso());
    const rows = series(s), cat = {}, hi = [...s.d].sort((a, b) => (b.interestRate || 0) - (a.interestRate || 0))[0];
    s.e.forEach((x) => { const c = x.category || "Uncategorised"; cat[c] = (cat[c] || 0) + x.amount * times(x, ymOf(new Date())); });
    const items = [
      hi?.interestRate > 0 ? `<p>Highest recorded interest: <strong>${esc(hi.lender)}</strong> at ${hi.interestRate}% a year. Extra payments here usually save the most interest.</p>` : "",
      !s.income ? need("Add at least one income record to see debt-to-income and savings figures.") : `<p>Debt-to-income: <strong>${s.dti}%</strong> (monthly debt payments ÷ monthly income). Savings after expenses and debt payments: <strong>${fmt(s.bal)}</strong>.</p>`,
      top ? `<p>Largest recorded expense: <strong>${esc(top.name)}</strong> at ${fmt(top.amount)}.</p>` : need("Add expenses to see spending patterns."),
      late.length ? `<p class="bad">${late.length} recorded payment date(s) are in the past. Review them and update the dates.</p>` : "",
      s.dti > 40 ? '<p class="warn">Your debt payments exceed 40% of income, a level often treated as stretched. Treat this as a prompt to review, not a verdict.</p>' : "",
      s.bal < 0 && s.income ? '<p class="bad">Recorded outgoings exceed recorded income.</p>' : ""
    ];
    const saved = scenariosForActiveWorkspace();
    el.innerHTML = `<h1>Financial Insights</h1><p class="sub">Calculated only from this workspace's records. Trends and reports need records over several months, and LEDGA stores no dated history yet.</p>${tabs("insights", sub, [["overview", "Overview"], ["reports", "Reports"], ["scenarios", "What-if scenarios"]])}<section class="app-panel" data-tab="overview">${items.join("")}</section><section class="app-panel" data-tab="reports" style="margin-top:14px"><h2>Income and expense trend</h2>${chart(rows)}</section><section class="app-panel" data-tab="reports" style="margin-top:14px"><h2>Monthly report</h2><div class="tbl"><table><thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Net</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.ym}</td><td>${fmt(r.income)}</td><td>${fmt(r.exp)}</td><td class="${r.income < r.exp ? "bad" : "good"}">${fmt(r.income - r.exp)}</td></tr>`).join("")}</tbody></table></div></section><section class="app-panel" data-tab="reports" style="margin-top:14px"><h2>This month by category</h2>${Object.entries(cat).map(([c, v]) => `<div class="bar"><span>${esc(c)}</span><i class="o" style="width:${(v / Math.max(...Object.values(cat))) * 100}%"></i><b>${fmt(v)}</b></div>`).join("") || need("Add expenses with categories to see this.")}</section><section class="app-panel" data-tab="reports" style="margin-top:14px"><h2>Repayment performance</h2>${s.r.length ? `<p>${s.r.length} payment(s) logged, totalling <strong>${fmt(s.repaid)}</strong>.</p>` : need("Log repayments in the Repayment Planner to see performance.")}</section>
      <section class="app-panel" data-tab="scenarios" style="margin-top:14px"><h2>What-if simulator</h2><form class="app-form" data-scenario><label>Scenario name<input name="name" required value="${getWorkspace() === "business" ? "Business cash-flow change" : "Personal cash-flow change"}"></label><label>Income change (₦, negative for reduction)<input name="incomeChange" type="number" step="100" value="0"></label><label>Expense change (₦, positive for increase)<input name="expenseChange" type="number" step="100" value="0"></label><label>Additional debt repayment (₦)<input name="debtRepayment" type="number" min="0" step="100" value="0"></label><button class="button" type="submit">Calculate scenario</button></form><div data-scenario-result aria-live="polite"></div></section>
      <section class="app-panel" data-tab="scenarios" style="margin-top:14px"><h2>Saved scenarios</h2>${saved.length ? saved.map((x) => `<div class="record-card"><h3>${esc(x.name)}</h3><p>${esc(x.result?.summary || "No result summary")}</p><small>${esc(x.createdAt.slice(0, 10))}</small></div>`).join("") : '<p class="state-message">No saved scenarios in this workspace.</p>'}</section>`;
    showTab(el, sub);
    const scenarioForm = el.querySelector("[data-scenario]");
    scenarioForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.target));
      const incomeChange = Number(data.incomeChange || 0);
      const expenseChange = Number(data.expenseChange || 0);
      const debtRepayment = Number(data.debtRepayment || 0);
      const currentIncome = s.income;
      const currentExpense = s.exp + s.pay;
      const projectedIncome = currentIncome + incomeChange;
      const projectedExpense = currentExpense + expenseChange + debtRepayment;
      const projectedSurplus = projectedIncome - projectedExpense;
      const projectedDebt = Math.max(0, s.debt - debtRepayment);
      const summary = `Projected surplus: ${fmt(projectedSurplus)}; projected debt: ${fmt(projectedDebt)}; assumptions: income change ${fmt(incomeChange)}, expense change ${fmt(expenseChange)}, additional repayment ${fmt(debtRepayment)}.`;
      saveScenario(data.name, { incomeChange, expenseChange, debtRepayment }, {
        summary,
        currentIncome,
        projectedIncome,
        currentExpense,
        projectedExpense,
        projectedSurplus,
        projectedDebt
      });
      el.querySelector("[data-scenario-result]").innerHTML = `<p><b>Projection only - no records changed.</b></p><div class="record-values"><div><span>Current surplus</span><strong>${fmt(s.bal)}</strong></div><div><span>Projected surplus</span><strong class="${projectedSurplus < 0 ? "bad" : "good"}">${fmt(projectedSurplus)}</strong></div><div><span>Projected debt</span><strong>${fmt(projectedDebt)}</strong></div></div><p class="sub">Assumptions: monthly income and expenses are changed by the amounts entered. Debt repayment is subtracted from recorded debt only in the projection.</p>`;
      setTimeout(() => draw(), 700);
    });
  },
  async business(el, sub = "overview") {
    const em = sessionEmail();
    if (activeWorkspaceCategory(em) !== "business") {
      if (BIZ_ONLY.includes(sub)) { el.innerHTML = '<h1>Business Finance</h1><section class="app-panel"><p>These tools are part of a LEDGA Business account, which is separate from your personal account. <a class="text-link" href="signup.html">Register a business account</a>. Your personal records stay separate.</p></section>'; return; }
      return views.businessLegacy(el, sub);
    }
    const BT = [["overview", "Overview"], ["income", "Income"], ["expenses", "Expenses"], ["receivables", "Receivables"], ["payables", "Payables"], ["loans", "Loans & debts"], ["repayments", "Repayments"], ["budgets", "Budgets & goals"], ["reports", "Reports"], ["health", "Financial Health"], ["team", "Team"]];
    const raw = rawRecords(em, "business"), ti = trialInfo(em), head = `<h1>Business Finance</h1>${tabs("business", sub, BT)}`;
    const banner = ti.active ? `<section class="app-panel"><b>Free trial: ${ti.daysLeft} day(s) left</b> (ends ${esc(String(ti.expiresAt).slice(0, 10))}). Trial gives full Business Pro access, is temporary and is not a paid plan. <a class="text-link" href="#/subscription">Choose a plan</a></section>` : ti.expired ? '<section class="app-panel"><b>Your free trial has ended.</b> Paid Business features are locked. All your records are kept and nothing was charged. <a class="text-link" href="#/subscription">Choose Business Growth or Pro</a></section>' : "";
    const panelOf = (name, title) => `<section class="app-panel"><h2>${title}</h2>${recordsPanel(name)}</section>`, initAll = () => el.querySelectorAll("[data-res]").forEach((p) => initializeRecordsPage(p.dataset.res, p));
    if (["income", "expenses", "receivables", "payables", "loans", "repayments"].includes(sub)) {
      const m = { income: ["incomes", "Business income"], expenses: ["expenses", "Business expenses"], receivables: ["receivables", "Customer receivables"], payables: ["payables", "Supplier payables and obligations"], loans: ["debts", "Business loans and debts"], repayments: ["repayments", "Repayments"] }[sub];
      el.innerHTML = head + banner + panelOf(m[0], m[1]); initAll(); return;
    }
    if (sub === "budgets") {
      const ym = new Date().toISOString().slice(0, 7), spent = (cat) => raw.expenses.filter((x) => !cat || x.category === cat).reduce((t, x) => t + x.amount * times(x, ym), 0);
      const perf = raw.budgets.map((b) => { const sp = spent(b.category), p = b.amount ? Math.round((sp / b.amount) * 100) : 0; return `<div class="bar"><span>${esc(b.name)}</span><i class="${p > 100 ? "neg" : ""}" style="width:${Math.min(100, p)}%"></i><b>${fmt(sp)} / ${fmt(b.amount)}</b></div>`; }).join("");
      el.innerHTML = head + banner + `<section class="app-panel"><h2>Budget performance (this month)</h2>${perf || '<p class="state-message">No budgets yet.</p>'}<p class="sub">Spending is taken from recorded expenses.</p></section>` + panelOf("budgets", "Budgets") + panelOf("goals", "Financial goals") + (check("business_multiple_budgets_goals").allowed ? "" : `<p class="state-message">${LOCK} Your plan allows one budget and one goal. Multiple budgets and goals are available on Business Pro.</p>`); initAll(); return;
    }
    if (sub === "reports") {
      const S = bizSummary(raw), prev = bizMonthly(raw, 6), cur3 = prev.slice(3), pre3 = prev.slice(0, 3), t = (a, k) => bsum(a, k), fc = bizForecast(raw);
      const pl = check("business_profit_loss").allowed ? `<section class="app-panel"><h2>Profit and loss summary</h2><p class="sub">Recorded cash movements and a calculated difference. This is management information, not audited accounts.</p><div class="tbl"><table><thead><tr><th>Month</th><th>Recorded income</th><th>Recorded expenses</th><th>Calculated net</th></tr></thead><tbody>${S.months.map((r) => `<tr><td>${r.ym}</td><td>${fmt(r.income)}</td><td>${fmt(r.exp)}</td><td>${fmt(r.income - r.exp)}</td></tr>`).join("")}<tr><th>Total</th><th>${fmt(S.income)}</th><th>${fmt(S.expenses)}</th><th>${fmt(S.net)}</th></tr></tbody></table></div>${check("business_financial_reports").allowed ? '<button class="button" type="button" data-csv>Download summary (CSV)</button>' : lockMini("business_financial_reports")}</section>` : lockMini("business_profit_loss");
      const cats = {}; raw.expenses.forEach((x) => { const c = x.category || "Uncategorised"; cats[c] = (cats[c] || 0) + x.amount * lastMonths().reduce((n, mm) => n + times(x, mm), 0); });
      const an = check("business_financial_analytics").allowed ? `<section class="app-panel"><h2>Financial analytics</h2><p>Last 3 months vs previous 3 months: income ${fmt(t(cur3, "income"))} vs ${fmt(t(pre3, "income"))}; expenses ${fmt(t(cur3, "exp"))} vs ${fmt(t(pre3, "exp"))}.</p>${Object.entries(cats).map(([c, v]) => `<div class="act"><span>${esc(c)}</span><b>${fmt(v)}</b></div>`).join("") || '<p class="state-message">Add expenses with categories.</p>'}</section>` : lockMini("business_financial_analytics");
      const de = check("business_debt_exposure").allowed ? `<section class="app-panel"><h2>Debt exposure and repayment analysis</h2><p>Outstanding debt ${fmt(S.debt)}; scheduled monthly repayments ${fmt(S.monthlyRepayments)}; repayments logged ${fmt(S.repaid)}; payables outstanding ${fmt(S.payablesOut)}.</p></section>` : lockMini("business_debt_exposure");
      const fo = check("business_cashflow_forecasting").allowed ? `<section class="app-panel"><h2>Cash-flow forecast (estimate)</h2>${fc ? `<p>Based on ${fc.basedOn} months of records, average net ${fmt(fc.avgNet)} per month. Projected cumulative net: ${fc.next.map((v, i) => `month +${i + 1}: ${fmt(v)}`).join(", ")}. This is an estimate from past records, not a prediction.</p>` : '<p class="state-message">Needs records in at least 3 months.</p>'}</section>` : lockMini("business_cashflow_forecasting");
      el.innerHTML = head + banner + pl + an + de + fo;
      el.querySelector("[data-csv]")?.addEventListener("click", () => { const csv = toCsv([["Month", "Recorded income", "Recorded expenses", "Calculated net"], ...S.months.map((r) => [r.ym, r.income, r.exp, r.income - r.exp]), ["Total", S.income, S.expenses, S.net]]); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "ledga-business-summary.csv"; a.click(); });
      return;
    }
    if (sub === "health") {
      const h = calcHealth(raw); saveSnapshot(em, h); const hist = healthHistory(em), adv = check("business_advanced_health_analytics").allowed, prev = hist[1];
      const hh = check("business_financial_health_history").allowed ? (adv ? hist : hist.slice(0, 3)) : [], ins = check("business_financial_health_insights").allowed;
      el.innerHTML = head + banner + `<section class="app-panel"><h2>Business Financial Health Score</h2>${h.score == null ? `<p class="state-message">Not available yet. LEDGA needs more recorded information to calculate a score.</p>` : `<div class="ring-row"><div class="ring" style="--p:${h.score}%"><b>${h.score}</b></div><div><span class="sub">Category</span><strong class="big">${esc(h.category)}</strong><span class="sub">${h.status === "provisional" ? "Provisional score" : "Calculated score"} · confidence ${h.coverage}% (${h.dataMonths} months of data)${prev ? ` · previous ${prev.score} (${h.score - prev.score >= 0 ? "+" : ""}${h.score - prev.score})` : ""}</span></div></div>`}<p class="sub">Last calculated ${esc(h.calculatedAt.slice(0, 16).replace("T", " "))}. Indicative management information from your recorded data. It is not a credit score, creditworthiness assessment or guarantee.</p>${h.missing.length ? `<p><b>Missing information:</b></p><ul>${h.missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</section>
      <section class="app-panel"><h2>Indicators</h2>${h.indicators.map((r) => `<div class="bar"><span>${esc(r.label)} (${r.weight}%)</span><i style="width:${r.score ?? 0}%"></i><b>${r.score ?? "n/a"}</b></div>${adv && r.detail ? `<p class="sub">${esc(r.detail)}${prev?.indicators?.[r.id] != null && r.score != null ? ` · previous ${prev.indicators[r.id]}` : ""}</p>` : ""}`).join("")}${adv ? "" : `<p class="sub">Detailed indicator breakdown is available on Business Pro.</p>`}</section>
      <section class="app-panel"><h2>Insights and recommendations</h2>${ins ? (h.insights.length ? `<ul>${h.insights.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><h3>Recommended actions</h3><ul>${(adv ? h.recs : h.recs.slice(0, 2)).map((x) => `<li>${esc(x)}</li>`).join("") || "<li>No actions suggested from the current records.</li>"}</ul>${adv ? "" : '<p class="sub">Detailed recommendations are available on Business Pro.</p>'}${h.positives.length ? `<p class="good">Positive: ${esc(h.positives.join(", "))}</p>` : ""}${h.attention.length ? `<p class="warn">Needs attention: ${esc(h.attention.join(", "))}</p>` : ""}` : '<p class="state-message">Add more records to generate insights.</p>') : lockMini("business_financial_health_insights")}</section>
      <section class="app-panel"><h2>Score history</h2>${check("business_financial_health_history").allowed ? (hh.length ? `<div class="tbl"><table><thead><tr><th>Date</th><th>Score</th><th>Category</th><th>Confidence</th></tr></thead><tbody>${hh.map((x) => `<tr><td>${esc(x.at.slice(0, 10))}</td><td>${x.score}</td><td>${esc(x.category)}</td><td>${x.coverage}%</td></tr>`).join("")}</tbody></table></div>${adv ? "" : '<p class="sub">Showing the latest 3 entries. Full history is on Business Pro.</p>'}` : '<p class="state-message">History appears once a score has been calculated.</p>') : lockMini("business_financial_health_history")}</section>`;
      return;
    }
    if (sub === "team") {
      const mem = teamMembers(em), limit = userLimit(em), roleOk = check("business_role_permissions").allowed;
      el.innerHTML = head + banner + `<section class="app-panel"><h2>Team (${1 + mem.length} of ${limit} authorised users)</h2><div class="tbl"><table><thead><tr><th>Member</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody><tr><td>${esc(em)}</td><td>Business Owner</td><td>Owner</td><td></td></tr>${mem.map((m) => `<tr><td>${esc(m.email)}</td><td>${roleOk ? `<select data-role="${esc(m.id)}">${TEAM_ROLES.map((r) => `<option ${r === m.role ? "selected" : ""}>${r}</option>`).join("")}</select>` : esc(m.role)}</td><td>${esc(m.status)}</td><td><button class="button-quiet" data-rm="${esc(m.id)}">Remove</button></td></tr>`).join("")}</tbody></table></div><form class="app-form" data-invite><label>Email<input type="email" name="email" required></label><label>Role<select name="role" ${roleOk ? "" : "disabled"}>${TEAM_ROLES.map((r) => `<option>${r}</option>`).join("")}</select></label><button class="button" type="submit">Invite member</button><p class="state-message" data-tmsg role="status"></p></form><p class="sub">${roleOk ? "" : "Role assignment is available on Business Pro. "}Invitations are recorded only; sending them and signing members in needs the backend.</p></section>`;
      el.querySelector("[data-invite]").addEventListener("submit", (e) => { e.preventDefault(); const f = e.target.elements, r = teamInvite({ owner: em, email: f.email.value, role: f.role.value }); el.querySelector("[data-tmsg]").textContent = r.message; if (r.ok) setTimeout(draw, 900); });
      el.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { teamRemove(em, b.dataset.rm); draw(); }));
      el.querySelectorAll("[data-role]").forEach((s2) => s2.addEventListener("change", () => { teamSetRole(em, s2.dataset.role, s2.value); draw(); }));
      return;
    }
    // overview
    const S = bizSummary(raw), h = check("business_financial_health_score").allowed ? calcHealth(raw) : null; if (h) saveSnapshot(em, h);
    const seriesRows = S.months.map((r) => ({ ym: r.ym, income: r.income, exp: r.exp }));
    el.innerHTML = head + banner + `<div class="grid tiles">${tile("Recorded income (6 mo)", fmt(S.income))}${tile("Recorded expenses (6 mo)", fmt(S.expenses))}${tile("Net position", fmt(S.net))}${tile("Customers owe you", fmt(S.receivablesOut))}${tile("You owe suppliers", fmt(S.payablesOut))}</div>
      <div class="grid two"><section class="app-panel"><h2>Cash flow</h2>${check("business_cashflow_monitoring").allowed ? (S.income || S.expenses ? chart(seriesRows) : '<p class="state-message">No income or expense records yet.</p>') : lockMini("business_cashflow_monitoring")}</section>
      <section class="app-panel"><h2>Financial Health ${h ? '<a class="text-link" href="#/business/health">Details →</a>' : ""}</h2>${h ? (h.score == null ? `<p class="state-message">Not available yet. ${esc(h.missing[0] || "Record more financial information.")}</p>` : `<div class="ring-row"><div class="ring" style="--p:${h.score}%"><b>${h.score}</b></div><div><strong class="big">${esc(h.category)}</strong><span class="sub">${h.status === "provisional" ? "Provisional" : "Calculated"} · confidence ${h.coverage}%</span></div></div>`) : lockMini("business_financial_health_score")}</section></div>
      <div class="grid two"><section class="app-panel"><h2>Upcoming repayments</h2>${S.upcoming.map((d) => `<div class="act"><span>${esc(d.lender)}</span><b>${fmt(d.monthlyPayment)} · ${esc(d.dueDate)}</b></div>`).join("") || '<p class="state-message">No upcoming repayments.</p>'}</section>
      <section class="app-panel"><h2>Goals</h2>${raw.goals.map((g) => `<div class="bar"><span>${esc(g.name)}</span><i style="width:${g.target ? Math.min(100, (Number(g.saved || 0) / g.target) * 100) : 0}%"></i><b>${fmt(g.saved || 0)} / ${fmt(g.target)}</b></div>`).join("") || '<p class="state-message">No goals yet.</p>'}</section></div>`;
  },
  async businessLegacy(el, sub = "overview") {
    if (!enabledWorkspaces().includes("business")) {
      el.innerHTML = `<h1>Business Finance</h1><p class="sub">A separate workspace for business records. Personal and business records are never mixed.</p><section class="app-panel"><button class="button" type="button" data-enable-biz>Create business workspace</button></section>`;
      return;
    }
    const tb = tabs("business", sub, [["overview", "Overview"], ["income", "Income"], ["expenses", "Expenses"], ["loans", "Loans & debts"], ["repayments", "Repayments"]]);
    if (sub !== "overview") {
      if (getWorkspace() !== "business") { setWorkspace("business"); draw(); return; }
      const map = { income: ["Business income", "incomes"], expenses: ["Business expenses", "expenses"], loans: ["Business loans & debts", "debts"], repayments: ["Business repayments", "repayments"] }, [t, res] = map[sub] || map.income;
      el.innerHTML = `<h1>Business Finance</h1><p class="sub">Business workspace records only. They are never mixed with personal records.</p>${tb}<section class="app-panel"><h2>${t}</h2>${recordsPanel(res)}</section>`;
      initializeRecordsPage(res, el.querySelector("[data-res]"));
      return;
    }
    const s = await load("business");
    el.innerHTML = `<h1>Business Finance</h1><p class="sub">Overview of the business workspace only.</p>${tb}${s.empty ? '<p class="state-message">No business records yet. Switch to the Business workspace to add them.</p>' : ""}<div class="grid tiles">${tile("Business income", fmt(s.income))}${tile("Business expenses", fmt(s.exp))}${tile("Business debt", fmt(s.debt))}${tile("Repayments / month", fmt(s.pay))}${tile("Cash flow", fmt(s.bal))}${tile("Repaid to date", fmt(s.repaid))}</div><section class="app-panel"><h2>Business cash flow</h2>${chart(series(s))}</section><section class="app-panel" style="margin-top:14px"><h2>Business loans & debts</h2>${s.d.length ? `<div class="tbl"><table><thead><tr><th>Lender</th><th>Balance</th><th>Monthly</th><th>Due</th></tr></thead><tbody>${s.d.map((d) => `<tr><td>${esc(d.lender)}</td><td>${fmt(d.balance)}</td><td>${fmt(d.monthlyPayment)}</td><td>${esc(d.dueDate)}</td></tr>`).join("")}</tbody></table></div>` : "<p class=\"state-message\">No business debts recorded.</p>"}</section><p></p>${getWorkspace() === "business" ? "" : '<button class="button" type="button" data-go-biz>Switch to business workspace</button>'}`;
  },
  async subscription(el, sub) {
    const em = sessionEmail(), acc = access(em), ti = trialInfo(em), cur = acc.sub, st = cur ? effectiveStatus(cur) : "none", pl = allPlans(acc.category), d10 = (x) => esc(String(x || "").slice(0, 10) || "—");
    ensureStarter(em); const mine = platformRead().payments.filter((p) =>
      p.userEmail === em &&
      (acc.category === "business" ? p.planId.startsWith("business_") : !p.planId.startsWith("business_"))
    ), pend = cur && (cur.pendingUpgrade || ["pending_payment", "awaiting_verification", "payment_failed"].includes(st));
    el.innerHTML = `<h1>Plans & Billing</h1><p class="sub">Plans control which features you can use. Starter is free. Paid plans open Flutterwave checkout in TEST mode: a successful checkout is only reported as "awaiting verification", and paid features unlock after LEDGA verifies the payment on the server (not available yet).</p>
      <section class="app-panel"><h2>Your subscription</h2><div class="tbl"><table><tbody><tr><th>Plan</th><td>${cur ? esc(getPlan(cur.planId).name) : "None"}</td></tr><tr><th>Status</th><td><b>${STATUS[st]}</b></td></tr>${ti.applicable && (ti.active || ti.expired) ? `<tr><th>Trial</th><td>${ti.active ? `${ti.daysLeft} day(s) left, ends ${d10(ti.expiresAt)}` : `Ended ${d10(ti.expiresAt)}`}</td></tr>` : ""}<tr><th>Started</th><td>${d10(cur?.startedAt)}</td></tr><tr><th>Renews / expires</th><td>${d10(cur?.expiresAt)}${cur?.cancelAtPeriodEnd ? " (cancels at period end)" : ""}</td></tr>${cur?.pendingChange ? `<tr><th>Scheduled change</th><td>Downgrade to ${esc(getPlan(cur.pendingChange.planId).name)} on ${d10(cur.pendingChange.effectiveAt)}</td></tr>` : ""}${cur?.pendingUpgrade ? `<tr><th>Upgrade</th><td>${esc(getPlan(cur.pendingUpgrade.planId).name)} awaiting verified payment</td></tr>` : ""}</tbody></table></div><p>Features available now: ${acc.open ? "all (business accounts are not restricted because no business plans are defined)" : acc.features.size ? [...acc.features].map((f) => esc(FEATURES[f].name)).join(", ") : "none (a verified paid plan is required)"}</p>${cur?.status === "active" && !cur.free && !cur.cancelAtPeriodEnd ? '<button class="button-quiet" type="button" data-cancel>Cancel at end of period</button>' : ""}</section>
      <div class="plans" style="margin-top:14px">${pl.map((p) => `<article class="plan ${cur?.planId === p.id && st === "active" ? "sel" : ""}"><h3>${esc(p.name)}</h3><strong>${p.trial ? `${p.trialDays}-day free trial` : p.price ? `${fmt(p.price)}<small>/month</small>` : "Free"}</strong>${p.trial ? "<p class=\"sub\">Temporary trial with full Business Pro access. Not a permanent free plan; nothing is charged automatically.</p>" : p.price ? "" : "<p class=\"sub\">₦0/month. Permanent free plan, no payment.</p>"}${p.userLimit ? `<p class="sub">Up to ${p.userLimit} authorised users</p>` : ""}<ul>${p.features.map((f) => `<li>${esc(FEATURES[f].name)}</li>`).join("")}</ul><button class="button button-secondary" type="button" data-pick="${p.id}" ${p.active && (!p.trial || ti.eligible) ? "" : "disabled"}>${!p.active ? "Unavailable" : p.trial ? (ti.eligible ? "Start free trial" : ti.active ? "Trial active" : "Trial already used") : cur?.planId === p.id && st === "active" ? "Current plan" : p.price === 0 ? (acc.plan && st === "active" && !cur.free ? "Switch to Starter (free)" : "Use Starter (free)") : acc.plan && p.rank < acc.plan.rank && st === "active" ? `Downgrade to ${esc(p.name)}` : `Select ${esc(p.name)}`}</button></article>`).join("")}</div>
      <p class="state-message" data-msg role="status"></p>
      ${SUBSCRIPTION_CONFIG.TEST_MODE ? `<section class="app-panel"><h2>Test tools <span class="tag">TEST ONLY</span></h2><p class="sub">Not a real payment. Test verification activates a plan for testing and is excluded from revenue. Turn TEST_MODE off in js/subscription/engine.js for production.</p><button class="button" type="button" data-testverify ${pend && !(st === "active" && !cur?.pendingUpgrade) ? "" : "disabled"}>Simulate verified payment</button> <button class="button-quiet" type="button" data-testexpire ${["active", "trial"].includes(cur?.status) ? "" : "disabled"}>Simulate expiry</button></section>` : ""}
      <section class="app-panel" style="margin-top:14px"><h2>Payment history</h2>${mine.length ? `<div class="tbl"><table><thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th></tr></thead><tbody>${mine.map((p) => `<tr><td>${d10(p.createdAt)}</td><td>${esc(p.planId)}</td><td>${fmt(p.amount)}</td><td>${esc(p.status.replace("_", " "))}${p.test ? " (test)" : ""}</td></tr>`).join("")}</tbody></table></div>` : '<p class="state-message">No payments yet.</p>'}</section>`;
    const msg = (t) => { el.querySelector("[data-msg]").textContent = t; };
    el.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", async () => {
      const r = requestPlan(em, b.dataset.pick); msg(r.message); if (!r.ok) return;
      if (r.paymentId) {
        const payment = platformRead().payments.find((p) => p.id === r.paymentId), me = platformRead().users.find((u) => u.email === em) || { email: em, name: em };
        try { await startCheckout({ payment, plan: getPlan(b.dataset.pick), user: me, onResult: (o, d) => { const status = recordCheckoutResult(em, r.paymentId, o, d); msg(status === "awaiting_verification" ? "Checkout reported success. Your payment is awaiting verification by LEDGA. Paid features unlock only after verification." : status === "cancelled" ? "Checkout closed. No payment was made." : "The payment did not complete or did not match the expected amount."); setTimeout(draw, 2500); } }); }
        catch (err) { msg(`${err.message}`); setTimeout(draw, 2500); }
      } else setTimeout(draw, 1200);
    }));
    el.querySelector("[data-cancel]")?.addEventListener("click", () => { msg(cancelSub(em).message); setTimeout(draw, 900); });
    el.querySelector("[data-testverify]")?.addEventListener("click", () => { testVerify(em); draw(); });
    el.querySelector("[data-testexpire]")?.addEventListener("click", () => { testSetExpiry(em, new Date(Date.now() - 864e5).toISOString()); draw(); });
    if (sub?.startsWith("pick-")) el.querySelector(`[data-pick="${sub.slice(5)}"]`)?.focus();
  },
  async ledger(el) {
    const entries = ledgerEntries(getWorkspace()).slice().sort((a, b) => String(b.transactionDate).localeCompare(String(a.transactionDate)));
    el.innerHTML = `<h1>Financial Ledger</h1><p class="sub">Confirmed financial events for the active workspace. Test records are clearly excluded from genuine totals.</p>
      <section class="app-panel"><div class="tbl"><table><thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Category</th><th>Amount</th><th>Status</th></tr></thead><tbody>${entries.map((entry) => `<tr><td>${esc(String(entry.transactionDate).slice(0, 10))}</td><td>${esc(entry.description)}</td><td>${esc(entry.transactionType)}</td><td>${esc(entry.category)}</td><td>${fmt(entry.amount)}</td><td>${entry.testRecord ? '<span class="tag">TEST RECORD</span>' : esc(entry.confirmationStatus)}</td></tr>`).join("") || '<tr><td colspan="6" class="state-message">No ledger events yet.</td></tr>'}</tbody></table></div></section>`;
  },
  async statements(el, sub = "import") {
    const items = reconciliationStatements();
    const filtered = sub === "bank" ? items.filter((item) => item.kind === "bank") : sub === "lender" ? items.filter((item) => item.kind === "lender") : items;
    const reviewCards = (itemsForReview) => itemsForReview.map((item) => {
      const rows = item.extracted?.rows || [];
      const comparison = sub === "reconciliation" ? compareStatementRows(item.id) : null;
      return `<article class="record-card"><div class="record-main"><div><h3>${esc(item.lender || "Statement")}</h3><p>${esc(item.kind)} · ${esc(item.fileName || "Manual entry")}</p></div><strong>${esc(item.status)}</strong></div>
        <div class="record-values"><div><span>Created</span><strong>${esc(String(item.createdAt).slice(0, 10))}</strong></div><div><span>Original document</span><strong>${esc(item.originalDocumentReference || item.fileName || "Manual entry")}</strong></div><div><span>Transactions</span><strong>${esc(rows.filter((row) => !row.excluded).length)} included</strong></div></div>
        ${rows.length ? `<form class="app-form" data-review="${esc(item.id)}"><div class="tbl"><table><thead><tr><th>Include</th><th>Date</th><th>Description</th><th>Reference</th><th>Amount</th><th>Type</th></tr></thead><tbody>${rows.map((row, index) => `<tr><td><input type="checkbox" name="include_${index}" ${row.excluded ? "" : "checked"} aria-label="Include row ${index + 1}"></td><td><input name="date_${index}" type="text" value="${esc(row.date)}"></td><td><input name="description_${index}" type="text" value="${esc(row.description)}"></td><td><input name="reference_${index}" type="text" value="${esc(row.reference || "")}"></td><td><input name="amount_${index}" type="number" step="0.01" value="${esc(row.amount)}"></td><td><select name="type_${index}" aria-label="Transaction type ${index + 1}"><option ${row.type !== "Debit" ? "selected" : ""}>Credit</option><option ${row.type === "Debit" ? "selected" : ""}>Debit</option></select></td></tr>`).join("")}</tbody></table></div><div class="form-actions"><button class="button" type="submit" name="reviewAction" value="save">Save review</button><button class="button-quiet" type="submit" name="reviewAction" value="approve">Approve for reconciliation</button></div><p class="state-message" data-review-result></p></form>` : '<p class="state-message">No extracted transaction rows are available. Import a CSV/TXT or provide extraction from an external processing service.</p>'}
        ${sub === "reconciliation" && comparison ? `<div class="grid three"><section class="app-panel"><h3>Exact matches</h3>${comparison.exact.length ? comparison.exact.map((match) => `<p>${esc(match.statementRow.date)} · ${esc(match.statementRow.description)} · ${fmt(match.statementRow.amount)}</p>`).join("") : '<p class="state-message">No exact matches.</p>'}</section><section class="app-panel"><h3>Likely matches</h3>${comparison.likely.length ? comparison.likely.map((match) => `<p>${esc(match.statementRow.description)} · ${fmt(match.statementRow.amount)}<br><small>${esc(match.reasons.join("; "))}</small></p>`).join("") : '<p class="state-message">No likely matches.</p>'}</section><section class="app-panel"><h3>Unmatched</h3>${comparison.unmatchedStatement.map((row) => `<p>Statement: ${esc(row.description)} · ${fmt(row.amount)}</p>`).join("")}${comparison.unmatchedLedger.map((entry) => `<p>LEDGA: ${esc(entry.description)} · ${fmt(entry.amount)}</p>`).join("") || '<p class="state-message">No unmatched LEDGA rows.</p>'}</section></div>` : ""}
        <form class="app-form" data-reconcile="${esc(item.id)}"><label>LEDGA balance<input name="existingBalance" type="number" step="0.01" required></label><label>Statement balance<input name="confirmedBalance" type="number" step="0.01" required></label><div class="form-actions"><button class="button" type="submit" name="decision" value="approve">Approve signed adjustment</button><button class="button-danger" type="submit" name="decision" value="reject">Reject</button></div><p class="state-message" data-result></p></form></article>`;
    }).join("");
    el.innerHTML = `<h1>Statement Import & Reconciliation</h1><p class="sub">Review statement data before it enters the ledger. Approvals are explicit and create an audit trail.</p>
      ${tabs("statements", sub, [["import", "Import"], ["review", "Review"], ["bank", "Bank statements"], ["lender", "Lender statements"], ["reconciliation", "Reconciliation"]])}
      ${sub === "import" ? `<section class="app-panel"><h2>Import statement</h2><form class="app-form" data-statement-form><label>Statement type<select name="kind"><option value="bank">Bank statement</option><option value="lender">Lender statement</option></select></label><label>Bank or lender name<input name="lender" required></label><label>Statement file (PDF, image, CSV or text)<input name="statementFile" type="file" accept=".csv,.txt,.pdf,image/*,.xls,.xlsx"><small>CSV/text files are parsed locally. PDF, image and spreadsheet files require document/OCR processing before extraction.</small></label><label>Transaction text or CSV<textarea name="transactionText" rows="7" placeholder="Date, description, amount, type&#10;2026-11-30, Customer payment, 50000, Credit"></textarea></label><p class="state-message" data-import-preview aria-live="polite"></p><button class="button" type="submit">Add for review</button></form></section>` : ""}
      <section class="app-panel" style="margin-top:14px"><h2>${sub === "reconciliation" ? "Reconciliation centre" : sub === "review" ? "Extraction review" : sub === "bank" ? "Bank statements" : sub === "lender" ? "Lender statements" : "Statements awaiting reconciliation"}</h2>${reviewCards(sub === "review" || sub === "reconciliation" ? filtered : filtered) || '<p class="state-message">No statements imported.</p>'}</section>`;
    const splitDelimitedRow = (line, delimiter) => {
      const cells = [];
      let cell = "", quoted = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
          else quoted = !quoted;
        } else if (char === delimiter && !quoted) {
          cells.push(cell.trim()); cell = "";
        } else cell += char;
      }
      cells.push(cell.trim());
      return cells;
    };
    const parseStatement = (text) => {
      const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 500);
      if (!lines.length) return [];
      const delimiter = lines[0].includes("\t") ? "\t" : ",";
      const rows = lines.map((line) => splitDelimitedRow(line, delimiter));
      const first = rows[0].map((cell) => cell.toLowerCase());
      const findIndex = (names) => first.findIndex((cell) => names.some((name) => cell.includes(name)));
      const dateIndex = findIndex(["date", "transaction"]);
      const descriptionIndex = findIndex(["description", "narration", "details", "particular"]);
      const amountIndex = findIndex(["amount", "credit", "debit"]);
      const typeIndex = findIndex(["type", "transaction type"]);
      const debitIndex = first.findIndex((cell) => cell.includes("debit"));
      const creditIndex = first.findIndex((cell) => cell.includes("credit"));
      const looksLikeHeader = dateIndex >= 0 || descriptionIndex >= 0 || amountIndex >= 0;
      const dataRows = looksLikeHeader ? rows.slice(1) : rows;
      return dataRows.map((parts) => {
        let date = dateIndex >= 0 ? parts[dateIndex] || "" : /^\d{4}-\d{2}-\d{2}|^\d{1,2}[/-]\d{1,2}/.test(parts[0]) ? parts[0] : "";
        let description = descriptionIndex >= 0 ? parts[descriptionIndex] || "Unlabelled transaction" : parts[1] || parts[0] || "Unlabelled transaction";
        let amountText = amountIndex >= 0 ? parts[amountIndex] : parts[2] || parts[1] || "0";
        let type = typeIndex >= 0 ? parts[typeIndex] || "" : "";
        if (debitIndex >= 0 && parts[debitIndex]) { amountText = parts[debitIndex]; type = "Debit"; }
        else if (creditIndex >= 0 && parts[creditIndex]) { amountText = parts[creditIndex]; type = "Credit"; }
        const amount = Number(String(amountText).replace(/,/g, "").replace(/[^0-9.-]/g, ""));
        if (type === "Debit" && amount > 0) description = `${description} (Debit)`;
        return { date, description, amount: Number.isFinite(amount) ? amount : 0, type: type || (amount >= 0 ? "Credit" : "Debit") };
      }).filter((row) => row.date || row.amount);
    };
    const statementForm = el.querySelector("[data-statement-form]");
    statementForm?.elements.statementFile?.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const preview = el.querySelector("[data-import-preview]");
      if (file.size > 10 * 1024 * 1024) {
        event.target.value = "";
        preview.textContent = "This file is over 10 MB. Choose a smaller statement file.";
        return;
      }
      if (!(/\.(csv|txt|pdf|jpg|jpeg|png|xls|xlsx)$/i.test(file.name))) {
        event.target.value = "";
        preview.textContent = "Unsupported file type. Choose CSV, TXT, PDF, JPG, JPEG, PNG, XLS or XLSX.";
        return;
      }
      if (/\.csv$|\.txt$/i.test(file.name)) {
        statementForm.elements.transactionText.value = await file.text();
        const rows = parseStatement(statementForm.elements.transactionText.value);
        preview.textContent = rows.length ? `${rows.length} transaction row(s) parsed locally and ready for review.` : "No transaction rows parsed yet.";
      } else if (/\.xlsx?$|\.pdf$/i.test(file.name)) {
        preview.textContent = "File selected but not extracted. PDF and Excel extraction requires a browser processing library or backend service; this app will not claim successful extraction.";
      } else {
        preview.textContent = "Image selected locally. OCR processing requires a browser OCR integration or backend service; confirm no extraction has occurred.";
      }
    });
    statementForm?.elements.transactionText?.addEventListener("input", (event) => {
      const rows = parseStatement(event.target.value);
      el.querySelector("[data-import-preview]").textContent = rows.length ? `${rows.length} transaction row(s) parsed and ready for review.` : "No transaction rows parsed yet.";
    });
    el.querySelector("[data-statement-form]")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.target));
      const file = event.target.elements.statementFile?.files?.[0];
      addStatement({
        ...data,
        fileName: file?.name || "",
        originalDocumentReference: file?.name || "Manual text entry",
        extracted: { rows: parseStatement(data.transactionText || "") }
      });
      draw();
    });
    el.querySelectorAll("[data-review]").forEach((form) => form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const action = event.submitter?.value || "save";
      const statement = reconciliationStatements().find((item) => item.id === form.dataset.review);
      const rows = (statement?.extracted?.rows || []).map((row, index) => ({
        ...row,
        excluded: !data.has(`include_${index}`),
        date: String(data.get(`date_${index}`) || "").trim(),
        description: String(data.get(`description_${index}`) || "").trim(),
        reference: String(data.get(`reference_${index}`) || "").trim(),
        amount: Number(data.get(`amount_${index}`) || 0),
        type: String(data.get(`type_${index}`) || "Credit")
      }));
      updateStatementReview(form.dataset.review, rows);
      if (action === "approve") approveStatementReview(form.dataset.review);
      const result = form.querySelector("[data-review-result]");
      if (result) result.textContent = action === "approve"
        ? "Review approved. These rows remain imported data and have not been posted to the ledger."
        : "Review saved. Imported rows remain separate from confirmed ledger records.";
      if (action === "approve") setTimeout(draw, 500);
    }));
    el.querySelectorAll("[data-reconcile]").forEach((form) => form.addEventListener("submit", (event) => {
      event.preventDefault();
      const submitter = event.submitter;
      const data = Object.fromEntries(new FormData(form));
      const result = reconcileStatement(form.dataset.reconcile, { existingBalance: data.existingBalance, confirmedBalance: data.confirmedBalance, approved: submitter?.value === "approve" });
      form.querySelector("[data-result]").textContent = `${result.status}. Difference: ₦${Number(result.difference).toLocaleString("en-NG")}.`;
    }));
  },
  async evidence(el) {
    el.innerHTML = `<h1>Financial Evidence Vault</h1><p class="sub">Documents are stored in IndexedDB for this browser and workspace. This is local development storage, not secure backend document storage.</p>
      <section class="app-panel"><h2>Add evidence</h2><form class="app-form" data-evidence-form><label>Document<input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.csv,.xls,.xlsx" required></label><label>Record type<select name="recordType"><option>General</option><option>Loan</option><option>Repayment</option><option>Income</option><option>Expense</option><option>Receivable</option><option>Payable</option><option>Bank transaction</option><option>Lender statement</option><option>Reconciliation</option><option>Accounting adjustment</option></select></label><label>Related record ID (optional)<input name="recordId"></label><label>Description<input name="description"></label><button class="button" type="submit">Store in local vault</button><p class="state-message" data-evidence-message></p></form></section>
      <section class="app-panel" style="margin-top:14px"><h2>Saved evidence</h2><input class="srch" type="search" data-evidence-search placeholder="Search document name, type or record" aria-label="Search evidence"><div class="data-list" data-evidence-list></div></section>`;
    const form = el.querySelector("[data-evidence-form]");
    const list = el.querySelector("[data-evidence-list]");
    const search = el.querySelector("[data-evidence-search]");
    let rows = [];
    const render = () => {
      const term = (search.value || "").trim().toLowerCase();
      const shown = !term ? rows : rows.filter((row) => [row.name, row.description, row.recordType, row.recordId].join(" ").toLowerCase().includes(term));
      list.innerHTML = shown.length ? shown.map((row) => `<article class="record-card"><div class="record-main"><div><h3>${esc(row.name)}</h3><p>${esc(row.recordType)} · ${esc(row.description || "No description")}</p></div><strong>${(row.size / 1024).toFixed(1)} KB</strong></div><div class="record-actions">${row.type.startsWith("image/") || row.type === "application/pdf" ? `<button class="button-quiet" type="button" data-preview="${esc(row.id)}">Preview</button>` : ""}<a class="button-quiet" data-download="${esc(row.id)}" href="#" download="${esc(row.name)}">Download</a><button class="button-danger" type="button" data-remove="${esc(row.id)}">Remove</button></div><div data-preview-area="${esc(row.id)}"></div></article>`).join("") : '<p class="state-message">No evidence documents in this workspace.</p>';
      list.querySelectorAll("[data-remove]").forEach((button) => button.addEventListener("click", async () => {
        await evidenceVault.remove(button.dataset.remove);
        rows = await evidenceVault.list(search.value);
        render();
      }));
      list.querySelectorAll("[data-preview]").forEach((button) => button.addEventListener("click", () => {
        const row = rows.find((item) => item.id === button.dataset.preview);
        if (!row) return;
        const url = evidenceVault.preview(row);
        const area = list.querySelector(`[data-preview-area="${CSS.escape(row.id)}"]`);
        area.innerHTML = row.type.startsWith("image/")
          ? `<img src="${url}" alt="${esc(row.name)}" style="max-width:100%;max-height:480px">`
          : `<iframe src="${url}" title="${esc(row.name)}" style="width:100%;height:480px"></iframe>`;
      }));
      list.querySelectorAll("[data-download]").forEach((link) => link.addEventListener("click", (event) => {
        event.preventDefault();
        const row = rows.find((item) => item.id === link.dataset.download);
        if (!row) return;
        const url = evidenceVault.preview(row);
        const download = document.createElement("a");
        download.href = url;
        download.download = row.name;
        download.click();
      }));
    };
    const load = async () => { rows = await evidenceVault.list(search.value); render(); };
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      try {
        await evidenceVault.add(data.get("file"), { recordType: data.get("recordType"), recordId: data.get("recordId"), description: data.get("description") });
        form.reset();
        el.querySelector("[data-evidence-message]").textContent = "Document stored in the local evidence vault.";
        await load();
      } catch (error) {
        el.querySelector("[data-evidence-message]").textContent = error.message || "Could not store document.";
      }
    });
    search.addEventListener("input", load);
    await load();
  },
  async notifications(el) {
    const s = await load(getWorkspace());
    const raw = await inWorkspace(getWorkspace(), () => Promise.all([getIncomes(), getExpenses(), getGoals()]));
    const [incomes, expenses, goals] = raw;
    const upcoming = [
      ...alertsOf(s.p).map((x) => ({ ...x, key: `payment|${x.key}`, label: x.title, amount: x.amount, date: x.date, kind: "Payment" })),
      ...incomes.filter((x) => x.testRecord !== true && x.nextDate).map((x) => ({ id: x.id, key: `income|${x.id}|${x.nextDate}`, label: x.source, amount: x.amount, date: x.nextDate, kind: "Expected income" })).filter((x) => x.date <= iso(30)),
      ...expenses.filter((x) => x.testRecord !== true && x.dueDate).map((x) => ({ id: x.id, key: `expense|${x.id}|${x.dueDate}`, label: x.name, amount: x.amount, date: x.dueDate, kind: "Recurring bill" })).filter((x) => x.date <= iso(30)),
      ...goals.filter((x) => x.testRecord !== true && x.deadline).map((x) => ({ id: x.id, key: `goal|${x.id}|${x.deadline}`, label: x.name, amount: x.target, date: x.deadline, kind: "Savings goal" })).filter((x) => x.date <= iso(30))
    ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    localStorage.setItem("solva.notifRead", JSON.stringify([...new Set([...readIds(), ...upcoming.map((x) => x.key)])]));
    document.querySelector(".badge")?.remove();
    el.innerHTML = `<h1>Notifications</h1><p class="sub">Reminders generated while the app is open. Reliable background scheduling requires a backend or platform notification service.</p><section class="app-panel">${upcoming.length ? upcoming.map((item) => `<p>${item.date < iso() ? '<span class="bad">Past due or overdue</span>' : '<span class="warn">Upcoming</span>'} · ${esc(item.kind)} · ${esc(item.label)} · ${fmt(item.amount)} · ${esc(item.date)}</p>`).join("") : '<p class="state-message">No repayments, income, bills or goals are due in the next 30 days.</p>'}</section>`;
  },
  async settings(el, sub = "profile") {
    const em = sessionEmail(); if (em && !platformRead().users.some((x) => x.email === em)) registerUser({ email: em }, "login");
    const me = platformRead().users.find((x) => x.email === em) || {}, biz = me.accountType === "business";
    let migration = null;
    try { migration = JSON.parse(localStorage.getItem("ledga.lastMigrationReport") || "null"); } catch { /* no report */ }
    const orgs = organisationsFor(em), activeOrg = getActiveOrganisation();
    let v2 = {};
    try { v2 = JSON.parse(localStorage.getItem("ledga.platform.v2") || "{}"); } catch { /* no V2 store */ }
    const quarantine = v2.quarantine || [];
    const duplicateDetails = migration?.report?.duplicateDetails || [];
    const migrationReview = migration?.report ? `<section class="app-panel"><h2>Automatic migration and backup</h2><p>Migration backup: <strong>ledga.browser-backup.v1</strong></p><p>Active data store: <strong>${esc(migration.report?.destinationKey || "ledga.platform.v2")}</strong></p><div class="record-values"><div><span>Original records</span><strong>${migration.report?.originalRecordCount || 0}</strong></div><div><span>Successfully migrated</span><strong>${migration.report?.successfullyMigrated || 0}</strong></div><div><span>Existing destination records</span><strong>${migration.report?.existingDestinationCount || 0}</strong></div><div><span>Duplicate records</span><strong>${migration.report?.duplicateCount || 0}</strong></div><div><span>Failed records</span><strong>${migration.report?.failedRecords || 0}</strong></div><div><span>Quarantined records</span><strong>${migration.report?.quarantinedCount || 0}</strong></div><div><span>Requires review</span><strong>${migration.report?.requiresReviewCount || 0}</strong></div></div><h3 style="margin-top:16px">Duplicates - preserved, not overwritten</h3>${duplicateDetails.length ? duplicateDetails.map((item) => `<p><strong>${esc(item.kind)}</strong> · ${esc(item.workspaceId)} · ${esc(item.reason)}<br><small>${esc(item.action)}</small></p>`).join("") : '<p class="state-message">No migration duplicates were detected.</p>'}<h3>Quarantine - recoverable source records</h3>${quarantine.length ? quarantine.map((item) => `<details><summary>${esc(item.sourceModule)} · ${esc(item.status)}</summary><pre>${esc(JSON.stringify(item.sourceRecord, null, 2))}</pre><p><small>${esc(item.reason)}</small></p></details>`).join("") : '<p class="state-message">No records are quarantined.</p>'}<div class="form-actions"><button class="button-quiet" type="button" data-backup>Download browser backup</button><button class="button-quiet" type="button" data-migration-report>Download migration report</button></div></section>` : '<section class="app-panel"><h2>Automatic migration and backup</h2><p class="state-message">No completed migration report is available for this browser origin.</p><button class="button-quiet" type="button" data-backup>Download browser backup</button></section>';
    el.innerHTML = `<h1>Settings</h1><p class="sub">Data mode: <strong>${DATA_MODE}</strong>. Mock records are stored only in this browser.</p>${tabs("settings", sub, [["profile", "Profile & workspace"], ["migration", "Migration review"]])}
      ${sub === "migration" ? migrationReview : `<section class="app-panel"><h2>Your profile (${biz ? "business" : "individual"} account)</h2><form class="app-form" data-profile><label>Name<input name="name" value="${esc(me.name || "")}"></label>${biz ? `<label>Business name<input name="businessName" value="${esc(me.businessName || "")}"></label><label>Industry<input name="industry" value="${esc(me.industry || "")}"></label>` : ""}<label>Phone<input name="phone" value="${esc(me.phone || "")}"></label><button class="button" type="submit">Save profile</button><p class="good" data-profile-msg></p></form></section><section class="app-panel"><h2>Business organisations</h2>${orgs.length ? `<div class="data-list">${orgs.map((org) => `<div class="act"><span>${esc(org.name)}</span><b>${org.id === activeOrg?.id ? "Active" : esc(org.status)}</b></div>`).join("")}</div>` : '<p class="state-message">No business organisation created yet.</p>'}<form class="app-form" data-org-form><label>Organisation name<input name="name" required></label><label>Phone (optional)<input name="phone"></label><label>Industry (optional)<input name="industry"></label><button class="button" type="submit">Create organisation</button><p class="state-message" data-org-msg></p></form></section><section class="app-panel"><h2>Demo data</h2><button class="button-danger" type="button" data-reset>Clear all demo records (both workspaces)</button></section>`}`;
  },
  async help(el) {
    el.innerHTML = `<h1>Help & Support</h1><p class="sub">LEDGA is a financial management tool, not a lender or payment processor.</p>
      <section class="app-panel"><h2>Contact support</h2><form class="app-form" data-support-form><label>Subject<input name="subject" required></label><label>Category<select name="category"><option>General</option><option>Account</option><option>Payments</option><option>Statements</option><option>Reconciliation</option><option>Subscriptions</option><option>Technical</option></select></label><label>Priority<select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></label><label>Message<textarea name="message" rows="6" required></textarea></label><button class="button" type="submit">Save support request</button><p class="state-message" data-support-result></p></form><p>Email <a class="text-link" href="mailto:hello@solva.ng">hello@solva.ng</a></p></section>`;
    el.querySelector("[data-support-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const result = submitSupportRequest(Object.fromEntries(new FormData(event.target)));
      el.querySelector("[data-support-result]").textContent = result.ok
        ? "Support request saved locally. It has not been delivered to a remote support team."
        : result.message;
      if (result.ok) event.target.reset();
    });
  }
};
const LABELS = { debts: ["Add debt", "Add a debt"], incomes: ["Add income source", "Add an income source"], expenses: ["Add expense", "Add an expense"], repayments: ["Log payment", "Log a payment"], receivables: ["Add receivable", "Add a receivable"], payables: ["Add payable", "Add a payable"], budgets: ["Add budget", "Add a budget"], goals: ["Add goal", "Add a goal"] };
const recordsPanel = (name) => `<div class="rp" data-res="${name}"><div><input class="srch" type="search" data-search placeholder="Search records" aria-label="Search records"><div class="data-list" data-record-list aria-live="polite"></div></div><div><h3 data-form-heading>${LABELS[name][1]}</h3><form class="app-form" data-record-form novalidate><div class="form-grid" data-form-fields></div><p class="form-error" data-form-error role="alert"></p><div class="form-actions"><button class="button" type="submit">${LABELS[name][0]}</button><button class="button-quiet" type="button" data-cancel-edit hidden>Cancel</button></div></form></div></div>`;
const seed = async () => {
  const q = await addDebt({ lender: "Demo QuickCash Loan", balance: 320000, monthlyPayment: 50000, dueDate: iso(6), interestRate: 12, testRecord: true });
  await addRepayment({ debtId: q.id, amount: 20000, date: iso(-10), note: "Demo payment", testRecord: true });
  await addDebt({ lender: "Demo Salary Advance", balance: 180000, monthlyPayment: 30000, dueDate: iso(12), interestRate: 5, testRecord: true });
  await addIncome({ source: "Demo salary", amount: 420000, frequency: "Monthly", nextDate: iso(20), category: "Salary", date: iso(-120), testRecord: true });
  await addExpense({ name: "Demo rent", amount: 140000, frequency: "Monthly", dueDate: iso(9), category: "Housing", date: iso(-120), testRecord: true });
};

let token = 0;
const draw = async () => {
  ensureStarter(sessionEmail());
  const isBiz = getWorkspace() === "business";
  if (isBiz) { enableBusiness(); checkTrialReminders(sessionEmail()); }
  const [route, subRoute] = (location.hash.replace("#/", "") || "dashboard").split("/"), my = ++token, ws = getWorkspace(), r = views[route] ? route : "dashboard";
  const link = ([id, l], className = "") => { const nf = needed(id, ""), locked = nf && !check(nf).allowed; return `<a${className ? ` class="${className}"` : ""} href="#/${id}" ${id === r ? 'aria-current="page"' : ""}>${ic(id)}<span>${l}</span>${locked ? `<i class="navlock" title="Locked: upgrade to unlock">${LOCK}</i>` : ""}</a>`; };
  const activeSection = [...MAIN, ...SUPPORT].find(([id]) => id === r)?.[1];
  const moreIsActive = !MOBILE_MAIN.some(([id]) => id === r);
  const opts = enabledWorkspaces().map((w) => `<option value="${w}" ${w === ws ? "selected" : ""}>${WORKSPACES[w]}</option>`).join("") +
    (!enabledWorkspaces().includes("business") ? '<option value="__add">+ Business workspace</option>' : "");
  let unread = 0;
  try { const seen = readIds(); unread = alertsOf((await load(ws)).p).filter((x) => !seen.includes(x.key)).length; } catch { /* API mode: no badge */ }
  if (my !== token) return;
  const u = who();
  document.body.classList.toggle("ws-business", ws === "business");
  document.getElementById("app").innerHTML = `<header class="tb"><a href="#/dashboard" aria-label="LEDGA dashboard"><img class="logo-img logo-full" src="assets/ledga-logo-compact.png" alt="LEDGA"><img class="logo-img logo-mark" src="assets/ledga-emblem.png" alt="LEDGA"></a><div class="tb-r"><span class="ws-badge">${WORKSPACES[ws].toUpperCase()}</span><select aria-label="Switch workspace" data-ws>${opts}</select><a class="bell" href="#/notifications" aria-label="Notifications${unread ? `, ${unread} unread` : ""}">${ic("notifications")}${unread ? `<b class="badge">${unread}</b>` : ""}</a><div class="av-wrap"><button class="av" type="button" data-avatar aria-haspopup="menu" aria-expanded="false" aria-label="Profile menu"><span class="avatar">${esc(u.ini)}</span>${ic("chev")}</button><div class="menu" role="menu" hidden><div class="menu-h"><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small></div>${[["subscription", "Plans & Billing"], ["notifications", "Notifications"], ["settings", "Settings"], ["help", "Help & Support"]].map(([id, l]) => `<a role="menuitem" href="#/${id}">${l}</a>`).join("")}<button type="button" role="menuitem" data-logout>Logout</button></div></div></div></header>
    <div class="shell"><aside class="sb"><nav aria-label="Main">${MAIN.map(link).join("")}</nav><hr><nav aria-label="Supporting">${SUPPORT.map(link).join("")}<button type="button" data-logout>${ic("logout")}<span>Logout</span></button></nav></aside>
    <main id="view" tabindex="-1" aria-live="polite"><div class="state-message state-loading"><span class="loading-spinner"></span>Loading…</div></main></div>
    <nav class="bn" aria-label="Main mobile">
      <div class="bn-more" id="mobile-more-menu" data-more-menu hidden>
        <section class="bn-more-group" aria-labelledby="more-finance-heading"><h2 id="more-finance-heading">More finance</h2><nav aria-label="More finance">${MOBILE_SECONDARY.map((item) => link(item, "bn-more-link")).join("")}</nav></section>
      </div>
      ${MOBILE_MAIN.map((item) => link(item, "bn-item")).join("")}
      <button class="bn-item bn-more-toggle${moreIsActive ? " is-active" : ""}" type="button" data-more-toggle aria-controls="mobile-more-menu" aria-expanded="false" aria-label="More navigation options${moreIsActive && activeSection ? `, current section ${activeSection}` : ""}">${ic("more")}<span>More</span></button>
    </nav>`;
  protectPage();
  document.querySelector("[data-ws]").addEventListener("change", (e) => { if (e.target.value === "__add") { enableBusiness(); setWorkspace("business"); } else setWorkspace(e.target.value); if (e.target.value !== "business" && location.hash.startsWith("#/business/")) location.hash = "#/dashboard"; draw(); });
  const el = document.getElementById("view");
  const need = needed(r, subRoute); if (need && !check(need).allowed) { el.innerHTML = lockPanel(need); return; }
  try { await views[r](el, subRoute); } catch (err) { if (my === token) el.innerHTML = `<p class="state-message state-error" role="alert">${esc(err.message || "Something went wrong.")}</p>`; return; }
  if (my !== token) return;
  el.querySelector("[data-seed]")?.addEventListener("click", async () => { await seed(); draw(); });
  el.querySelector("[data-enable-biz]")?.addEventListener("click", () => { enableBusiness(); setWorkspace("business"); draw(); });
  el.querySelector("[data-go-biz]")?.addEventListener("click", () => { setWorkspace("business"); draw(); });
  el.querySelector("[data-profile]")?.addEventListener("submit", (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); updateUser(sessionEmail(), Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]))); el.querySelector("[data-profile-msg]").textContent = "Profile saved."; });
  el.querySelector("[data-org-form]")?.addEventListener("submit", (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const r = createOrganisation({ ownerEmail: sessionEmail(), ...f }); el.querySelector("[data-org-msg]").textContent = r.message || `Organisation "${r.organisation.name}" created.`; if (r.ok) setTimeout(draw, 700); });
  el.querySelector("[data-backup]")?.addEventListener("click", () => {
    const backup = localStorage.getItem("ledga.browser-backup.v1") || "{}";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([backup], { type: "application/json" }));
    a.download = "ledga-browser-backup-v1.json";
    a.click();
  });
  el.querySelector("[data-migration-report]")?.addEventListener("click", () => {
    const report = localStorage.getItem("ledga.lastMigrationReport") || "{}";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([report], { type: "application/json" }));
    a.download = "ledga-migration-report.json";
    a.click();
  });
  el.querySelector("[data-reset]")?.addEventListener("click", () => { if (confirm("Clear all demo records in both workspaces?")) { resetMockData(); draw(); } });
};
document.addEventListener("click", (e) => { if (e.target.closest("[data-start-trial]")) { const r = startTrial(sessionEmail()); if (r.ok) draw(); }
  const moreMenu = document.querySelector("[data-more-menu]");
  const moreToggle = e.target.closest("[data-more-toggle]");
  if (moreMenu) {
    if (moreToggle) { moreMenu.hidden = !moreMenu.hidden; moreToggle.setAttribute("aria-expanded", String(!moreMenu.hidden)); }
    else if (!e.target.closest("[data-more-menu]")) { moreMenu.hidden = true; document.querySelector("[data-more-toggle]")?.setAttribute("aria-expanded", "false"); }
  }
  const m = document.querySelector(".menu"), b = document.querySelector("[data-avatar]");
  if (!m) return;
  m.hidden = e.target.closest("[data-avatar]") ? !m.hidden : !e.target.closest(".menu") ? true : m.hidden && false;
  if (e.target.closest(".menu a")) m.hidden = true;
  b.setAttribute("aria-expanded", String(!m.hidden));
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { const m = document.querySelector(".menu"), moreMenu = document.querySelector("[data-more-menu]"); if (m) m.hidden = true; if (moreMenu) moreMenu.hidden = true; document.querySelector("[data-avatar]")?.setAttribute("aria-expanded", "false"); document.querySelector("[data-more-toggle]")?.setAttribute("aria-expanded", "false"); } });
addEventListener("hashchange", draw);
draw();
