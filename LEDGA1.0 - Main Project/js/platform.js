// Shared platform store: the single local data source used by BOTH the customer site and the admin portal (same browser origin).
// LIMITATION: localStorage is per browser. It does not sync across devices, browsers or users. A backend database replaces this later.
const KEY = "ledga.platform.v1";
const V2_KEY = "ledga.platform.v2";
const fresh = () => ({ users: [], events: [], notifications: [], payments: [], subscriptions: [], support: [], audit: [], planConfig: {}, planChanges: [], healthHistory: {}, teams: {}, scenarios: {}, adminSettings: { emailAlerts: true, failedPaymentAlerts: true, requireStrongPasswords: true, sessionTimeoutMinutes: 30 } });
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const now = () => new Date().toISOString();
export const read = () => {
  const activeKey = localStorage.getItem("ledga.activeDataStore") === V2_KEY ? V2_KEY : KEY;
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(activeKey)) }; } catch { return fresh(); }
};
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("ledga-platform") : null;
export const write = (fn) => {
  const activeKey = localStorage.getItem("ledga.activeDataStore") === V2_KEY ? V2_KEY : KEY;
  const s = read();
  fn(s);
  try { localStorage.setItem(activeKey, JSON.stringify(s)); } catch { /* storage full or blocked */ }
  channel?.postMessage("change");
  return s;
};
export const onChange = (cb) => { channel?.addEventListener("message", cb); addEventListener("storage", (e) => { if (e.key === KEY || e.key === V2_KEY || e.key === "solva.mock.v1") cb(); }); };
export const sessionEmail = () => { try { return JSON.parse(localStorage.getItem("solva.session"))?.user?.email?.toLowerCase() || ""; } catch { return ""; } };
export const logEvent = (type, text, { actor = sessionEmail(), category, notify = false, meta = {} } = {}) => write((s) => {
  const at = now(); s.events.unshift({ id: uid(), type, actor, text, at, meta });
  if (notify) s.notifications.unshift({ id: uid(), category: category || type, title: text, body: actor, at, read: false });
});
export const isSuspended = (email) => read().users.find((u) => u.email === email.toLowerCase())?.status === "suspended";
// source: "signup" | "login". The mock login accepts any email, so a first login also creates a user record (source recorded).
// source: "signup" | "login". The mock login accepts any email, so a first login also creates an individual user record.
// Duplicates are prevented by email. accountType: "individual" | "business". Only supplied fields are stored; nothing is invented.
export const registerUser = ({ name, email, accountType, businessName, phone, industry }, source) => write((s) => {
  const e = email.toLowerCase(), at = now(); let u = s.users.find((x) => x.email === e);
  const extra = { ...(accountType && { accountType }), ...(businessName && { businessName }), ...(phone && { phone }), ...(industry && { industry }) };
  if (!u) {
    u = { id: uid(), name: name || e.split("@")[0], email: e, accountType: "individual", createdAt: at, lastActive: at, status: "active", source, ...extra }; s.users.push(u);
    const label = u.accountType === "business" ? "business" : "individual"; s.events.unshift({ id: uid(), type: "user_registered", actor: e, text: `New ${label} account registered (${source})`, at, meta: { accountType: u.accountType } });
    s.notifications.unshift({ id: uid(), category: "account", title: `New ${label} account registered`, body: e, at, read: false });
  } else { if (name) u.name = name; Object.assign(u, extra); u.lastActive = at; s.events.unshift({ id: uid(), type: source === "signup" ? "profile_updated" : "user_login", actor: e, text: source === "signup" ? "Account details updated" : "User signed in", at, meta: {} }); }
});
export const updateUser = (email, patch) => { write((s) => { const u = s.users.find((x) => x.email === email.toLowerCase()); if (u) Object.assign(u, patch); }); logEvent("profile_updated", "Profile updated", { actor: email, notify: true, category: "account" }); };
// Payments. Frontend may only record attempts and what the provider's browser callback claims. "verified" must come from the server.
export const paymentService = {
  // The reference is generated here only because there is no backend. The backend must generate it and decide the amount.
  recordAttempt: ({ userEmail, planId, amount, currency = "NGN", provider, reference }) => { const id = uid(), ref = reference || `LEDGA-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`; write((s) => { s.payments.unshift({ id, userEmail, planId, amount, currency, provider, reference: ref, status: "pending", createdAt: now(), updatedAt: now() }); }); logEvent("payment_attempt", "Payment initiated (not yet verified)", { actor: userEmail, notify: true, category: "payment", meta: { id, planId } }); return id; },
  // What the browser reports. Never "verified". Idempotent: a payment already past "pending" ignores duplicate callbacks.
  recordBrowserCallback: (id, outcome, details = {}) => { let result = null; write((s) => { const p = s.payments.find((x) => x.id === id); if (!p) return; result = p.status; if (p.status !== "pending") return;
    if (outcome === "success") { const bad = (details.amount != null && Number(details.amount) !== p.amount) || (details.currency && details.currency !== p.currency); if (bad) { p.status = "failed"; p.mismatch = true; } else { p.status = "awaiting_verification"; p.providerTransactionId = String(details.transactionId || ""); } }
    else p.status = outcome === "cancelled" ? "cancelled" : "failed"; p.updatedAt = now(); result = p.status; }); return result; }
  // No setVerified here on purpose: the backend verifies the transaction with Flutterwave and updates the central record.
};
// Reads the customer records written by js/api.js (all workspaces) for the admin views.
export const allRecords = () => { let db = {}; try { db = JSON.parse(localStorage.getItem("solva.mock.v1")) || {}; } catch { /* none */ } const rows = [], L = { debts: ["Debt", "lender", "balance"], incomes: ["Income", "source", "amount"], expenses: ["Expense", "name", "amount"], repayments: ["Repayment", "debtName", "amount"] };
  Object.entries(db).forEach(([workspace, b]) => Object.entries(L).forEach(([k, [kind, t, a]]) => (b[k] || []).filter((r) => r.testRecord !== true).forEach((r) => rows.push({ id: r.id, kind, workspace, owner: r.ownerEmail || "", title: r[t], amount: Number(r[a] || 0), date: r.date || r.dueDate || r.nextDate || "" })))); return rows; };

// Raw customer records for one owner in one workspace (all eight collections). Used by finance, health and admin views.
export const rawRecords = (owner, workspace = "business") => { let db = {}; try { db = JSON.parse(localStorage.getItem("solva.mock.v1")) || {}; } catch { /* none */ }
  const b = db[workspace] || {}, own = (k) => (b[k] || []).filter((r) => r.testRecord !== true && (r.ownerEmail || "") === owner);
  return Object.fromEntries(["debts", "incomes", "expenses", "repayments", "receivables", "payables", "budgets", "goals"].map((k) => [k, own(k)])); };

export const saveScenario = (name, changes, result) => {
  const owner = sessionEmail();
  const workspaceId = localStorage.getItem("solva.workspace") || "personal";
  const scenario = { id: uid(), ownerEmail: owner, workspaceId, name: String(name || "Untitled scenario").trim(), changes, result, createdAt: now() };
  write((s) => {
    s.scenarios ??= {};
    s.scenarios[owner] ??= [];
    s.scenarios[owner].unshift(scenario);
    s.scenarios[owner] = s.scenarios[owner].slice(0, 30);
  });
  return scenario;
};

export const scenariosForActiveWorkspace = () => {
  const owner = sessionEmail();
  const workspaceId = localStorage.getItem("solva.workspace") || "personal";
  return (read().scenarios?.[owner] || []).filter((scenario) => scenario.workspaceId === workspaceId);
};

export const submitSupportRequest = ({ subject, category, priority = "Normal", message }) => {
  const record = { id: uid(), ownerEmail: sessionEmail(), subject: String(subject || "").trim(),
    category: String(category || "General"), priority, message: String(message || "").trim(),
    status: "Open", received: now() };
  if (!record.subject || !record.message) return { ok: false, message: "Add both a subject and a message." };
  write((s) => s.support.unshift(record));
  logEvent("support_request_created", "Support request created", { notify: true, category: "support", meta: { requestId: record.id } });
  return { ok: true, record };
};
