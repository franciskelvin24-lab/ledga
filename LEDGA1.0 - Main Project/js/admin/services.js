// Admin service layer. UI code calls only these functions. DATA_SOURCE "local" reads the shared store; "api" calls the backend (docs/ADMIN_API.md).
import { PLANS } from "../config.js";
import { ADMIN_CONFIG } from "./config.js";
import { request, qs } from "./apiClient.js";
import { read, write, allRecords, logEvent as platformLog } from "../platform.js";
import { plans as enginePlans, effectiveStatus, getPlan, updatePlanConfig, access as engineAccess, trialInfo } from "../subscription/engine.js";
import { rawRecords } from "../platform.js";
import { calcHealth, history as healthHistory } from "../business/health.js";
import { FEATURES } from "../subscription/plans.js";
import { getSession } from "./roles.js";
const live = () => ADMIN_CONFIG.DATA_SOURCE === "api";
const L = (v) => Promise.resolve(structuredClone(v));
const has = (o, q) => !q || Object.values(o).join(" ").toLowerCase().includes(q.toLowerCase());
const DAY = 864e5, ACTIVE_DAYS = 30; // Active user rule: any recorded activity within the last 30 days.
const isActive = (u) => Date.now() - Date.parse(u.lastActive) <= ACTIVE_DAYS * DAY;

export const auditLogService = {
  list: (q = {}) => live() ? request(`/audit-logs?${qs(q)}`) : L(read().audit.filter((a) => has(a, q.q))),
  // Local log lives in browser storage: NOT secure or tamper-proof. The backend must write immutable server-side records.
  record: (action, target, status = "success") => live() ? request("/audit-logs", { method: "POST", body: { action, target, status } }) : (write((s) => { s.audit.unshift({ id: `${Date.now()}`, admin: getSession()?.email || "unknown", action, target, at: new Date().toISOString().slice(0, 16).replace("T", " "), status }); }), Promise.resolve())
};
const acct = (email) => read().users.find((u) => u.email === email)?.accountType || "individual";
const sumBy = (rows, f) => rows.reduce((t, r) => t + f(r), 0);
export const userService = {
  // type: "individual" | "business". Plan shows the active plan; a pending request is shown separately.
  list: (q = {}) => live() ? request(`/users?${qs(q)}`) : (() => { const s = read(); return L(s.users.filter((u) => (!q.type || u.accountType === q.type) && has({ n: u.name, e: u.email, b: u.businessName || "", p: u.phone || "" }, q.q) && (!q.status || u.status === q.status)).map((u) => { const mine = s.subscriptions.filter((x) => x.userEmail === u.email), sub = mine.find((x) => effectiveStatus(x) === "active") || mine[0]; return { ...u, active: isActive(u), plan: sub?.planId || "none", subStatus: sub ? effectiveStatus(sub) : "none" }; }).filter((u) => !q.plan || u.plan === q.plan)); })(),
  get: async (id) => { if (live()) return request(`/users/${id}`); const s = read(), u = s.users.find((x) => x.id === id), ws = u.accountType === "business" ? "business" : "personal", recs = allRecords().filter((r) => r.owner === u.email), mine = recs.filter((r) => r.workspace === ws), inc = sumBy(mine.filter((r) => r.kind === "Income"), (r) => r.amount), exp = sumBy(mine.filter((r) => r.kind === "Expense"), (r) => r.amount);
    return L({ ...u, events: s.events.filter((e) => e.actor === u.email).slice(0, 15), records: recs, summary: { workspace: ws, income: inc, expenses: exp, cashFlow: inc - exp, debt: sumBy(mine.filter((r) => r.kind === "Debt"), (r) => r.amount), repaid: sumBy(mine.filter((r) => r.kind === "Repayment"), (r) => r.amount) }, trial: trialInfo(u.email), health: u.accountType === "business" ? (() => { const h = calcHealth(rawRecords(u.email, "business")); return { score: h.score, category: h.category, status: h.status, coverage: h.coverage }; })() : null, payments: s.payments.filter((p) => p.userEmail === u.email), subscriptions: s.subscriptions.filter((x) => x.userEmail === u.email).map((x) => ({ ...x, status: effectiveStatus(x) })), access: (() => { const a = engineAccess(u.email); return { plan: a.plan?.name || "None", status: a.status, features: [...a.features].map((f) => FEATURES[f].name) }; })() }); },
  // Local suspension is honoured by the customer login in this browser only. The backend must enforce it for real sessions.
  setStatus: async (id, status) => { if (live()) return request(`/users/${id}/status`, { method: "PATCH", body: { status } }); const u = read().users.find((x) => x.id === id); write((s) => { s.users.find((x) => x.id === id).status = status; }); await auditLogService.record(`${u.accountType === "business" ? "Business" : "Individual"} account ${status}`, u.email); return L({ id, status }); }
};
export const subscriptionService = {
  plans: () => live() ? request("/subscriptions/plans") : (() => { const st = read(), subs = st.subscriptions.filter((x) => effectiveStatus(x) === "active"), pays = st.payments.filter((p) => p.status === "verified" && !p.test); return L(enginePlans().map((p) => ({ ...p, features: p.features, marketing: p.marketing, free: p.price === 0, individual: subs.filter((x) => x.planId === p.id && x.accountType !== "business").length, business: subs.filter((x) => x.planId === p.id && x.accountType === "business").length, subscribers: subs.filter((x) => x.planId === p.id).length, revenue: pays.filter((x) => x.planId === p.id).reduce((t, x) => t + x.amount, 0) }))); })(),
  records: (q = {}) => live() ? request(`/subscriptions?${qs(q)}`) : L(read().subscriptions.map((r) => ({ ...r, status: effectiveStatus(r), features: getPlan(r.planId)?.features.map((f) => FEATURES[f].name) || [], period: "monthly", userLimit: getPlan(r.planId)?.userLimit ?? null, trialEnds: r.status === "trial" || r.planId === "business_starter_trial" ? r.expiresAt : null, paymentStatus: r.free ? "not required (free)" : (read().payments.find((p) => p.id === (r.pendingUpgrade?.paymentId || r.paymentId))?.status || "none").replace("_", " "), reference: r.free ? "none" : read().payments.find((p) => p.id === (r.pendingUpgrade?.paymentId || r.paymentId))?.reference || "" })).filter((r) => (!q.status || r.status === q.status) && (!q.type || r.accountType === q.type) && (!q.plan || r.planId === q.plan) && (!q.period || r.period === q.period)))
};
// Plan and feature management. Prices are intentionally not editable here. Every change is stored in planChanges and the audit log.
export const planManagementService = {
  list: () => live() ? request("/plans") : L({ plans: enginePlans(), features: Object.entries(FEATURES).map(([id, f]) => ({ id, ...f })), changes: read().planChanges || [] }),
  update: async (planId, patch) => { if (live()) return request(`/plans/${planId}`, { method: "PATCH", body: patch }); updatePlanConfig(planId, patch, getSession()?.email || "unknown"); await auditLogService.record("Plan configuration changed", `plan:${planId} ${patch.feature ? `${patch.feature.id}=${patch.feature.on}` : Object.keys(patch).join(",")}`); return L(patch); }
};
export const paymentAdminService = { list: (q = {}) => live() ? request(`/payments?${qs(q)}`) : L(read().payments.map((p) => ({ ...p, accountType: acct(p.userEmail) })).filter((p) => has(p, q.q) && (!q.status || p.status === q.status) && (!q.type || p.accountType === q.type))) };
const recs = () => allRecords().map((r) => ({ ...r, accountType: r.owner ? acct(r.owner) : "unknown" }));
export const financialRecordService = { list: (q = {}) => live() ? request(`/records?${qs(q)}`) : L(recs().filter((r) => r.kind !== "Repayment" && has(r, q.q) && (!q.kind || r.kind === q.kind) && (!q.workspace || r.workspace === q.workspace) && (!q.type || r.accountType === q.type))) };
export const repaymentService = { list: (q = {}) => live() ? request(`/repayments?${qs(q)}`) : L({ repayments: recs().filter((r) => r.kind === "Repayment" && has(r, q.q) && (!q.type || r.accountType === q.type)), obligations: recs().filter((r) => r.kind === "Debt" && has(r, q.q) && (!q.type || r.accountType === q.type)) }) };
export const analyticsService = {
  get: async ({ days = 30, type = "" } = {}) => {
    if (live()) return request(`/analytics?${qs({ days, type })}`);
    const s = read(), n = Math.min(12, Math.max(4, Math.round(days / 7))), step = (days * DAY) / n, end = Date.now(), start = end - days * DAY;
    const users = s.users.filter((u) => !type || u.accountType === type), ind = (u) => u.accountType !== "business", em = new Set(users.map((u) => u.email));
    const growth = Array.from({ length: n }, (_, i) => { const a = start + i * step, b = a + step, upto = users.filter((u) => Date.parse(u.createdAt) <= b); return { label: new Date(b).toISOString().slice(5, 10), individual: upto.filter(ind).length, business: upto.filter((u) => !ind(u)).length, total: upto.length, active: new Set(s.events.filter((e) => { const t = Date.parse(e.at); return t > a && t <= b && em.has(e.actor); }).map((e) => e.actor)).size }; });
    const newNow = users.filter((u) => Date.parse(u.createdAt) > start).length, pays = s.payments.map((p) => ({ ...p, accountType: acct(p.userEmail) })).filter((p) => !type || p.accountType === type), ver = pays.filter((p) => p.status === "verified" && !p.test), subs = s.subscriptions.filter((x) => !type || x.accountType === type), r = recs().filter((x) => !type || x.accountType === type), kinds = {};
    s.events.filter((e) => !e.actor || em.has(e.actor)).forEach((e) => { kinds[e.type] = (kinds[e.type] || 0) + 1; });
    const cnt = (st) => subs.filter((x) => effectiveStatus(x) === st).length, act = (biz) => subs.filter((x) => effectiveStatus(x) === "active" && (x.accountType === "business") === biz), split = (l) => ({ active: l.length, paid: l.filter((x) => !x.free).length, free: l.filter((x) => x.free).length });
    return L({ growth, totalUsers: users.length, individuals: users.filter(ind).length, businesses: users.filter((u) => !ind(u)).length, activeUsers: users.filter(isActive).length, newUsers: newNow, newUsersPrev: users.filter((u) => { const t = Date.parse(u.createdAt); return t <= start && t > start - days * DAY; }).length,
      verifiedRevenue: sumBy(ver, (p) => p.amount), revenueIndividual: sumBy(ver.filter((p) => p.accountType !== "business"), (p) => p.amount), revenueBusiness: sumBy(ver.filter((p) => p.accountType === "business"), (p) => p.amount),
      payments: { testVerified: pays.filter((p) => p.status === "verified" && p.test).length, pending: pays.filter((p) => ["pending", "awaiting_verification"].includes(p.status)).length, failed: pays.filter((p) => p.status === "failed").length, refunded: pays.filter((p) => p.status === "refunded").length, verified: ver.length },
      subs: { active: cnt("active"), pending: cnt("pending_payment") + cnt("awaiting_verification"), expired: cnt("expired"), cancelled: cnt("cancelled"), suspended: cnt("suspended"), failed: cnt("payment_failed") }, activeSubscribers: act(false).concat(act(true)).filter((x) => !x.free).length, subsInd: split(act(false)), subsBiz: { ...split(act(true)), trial: subs.filter((x) => x.accountType === "business" && effectiveStatus(x) === "trial").length }, bizBreakdown: (() => { const bz = subs.filter((x) => x.accountType === "business"), es = bz.map(effectiveStatus), act2 = (p) => bz.filter((x) => effectiveStatus(x) === "active" && x.planId === p).length; return { trial: es.filter((x) => x === "trial").length, trialExpired: es.filter((x) => x === "trial_expired").length, growth: act2("business_growth"), pro: act2("business_pro"), pending: es.filter((x) => ["pending_payment", "awaiting_verification"].includes(x)).length, failed: es.filter((x) => x === "payment_failed").length, cancelled: es.filter((x) => x === "cancelled").length }; })(),
      transactions: r.filter((x) => x.kind !== "Debt").length + pays.length, usage: Object.entries(kinds).sort((a, b) => b[1] - a[1]) });
  }
};
export const notificationService = {
  list: (q = {}) => live() ? request(`/notifications?${qs(q)}`) : L(read().notifications.filter((n) => !q.category || n.category === q.category)),
  markRead: async (id) => { if (live()) return request(`/notifications/${id}/read`, { method: "PATCH" }); write((s) => { const n = s.notifications.find((x) => x.id === id); if (n) n.read = true; }); return L({ id }); },
  markAllRead: async () => { if (live()) return request("/notifications/read-all", { method: "PATCH" }); write((s) => s.notifications.forEach((n) => { n.read = true; })); return L({}); },
  unread: async () => (await notificationService.list()).filter((n) => !n.read).length
};
export const activityService = { recent: (limit = 8) => live() ? request(`/activity?limit=${limit}`) : L(read().events.slice(0, limit)) };
export const supportService = { list: (q = {}) => live() ? request(`/support?${qs(q)}`) : L(read().support.filter((r) => has(r, q.q))) };
export const systemHealthService = {
  // Never reports a service as operational without a real check. Local mode has no backend, so every service is not connected.
  get: () => live() ? request("/system-health") : L({ checkedAt: null, services: [["Backend / API", "not_connected"], ["Database", "not_connected"], ["Server-side payment verification", "awaiting_backend"], ["Authentication service", "awaiting_backend"], ["Security enforcement", "awaiting_backend"]] })
};
export const settingsService = {
  get: () => live() ? request("/settings") : L(read().adminSettings),
  save: async (patch) => { if (live()) return request("/settings", { method: "PATCH", body: patch }); write((s) => { Object.assign(s.adminSettings, patch); }); await auditLogService.record("Settings changed", "settings"); return L(patch); }
};
export const adminService = { logEvent: platformLog };

// Aggregate and per-business Financial Health. Live calculation from the business's recorded data (provisional, frontend only).
export const businessHealthService = {
  list: (q = {}) => live() ? request(`/business-health?${qs(q)}`) : (() => { const rows = read().users.filter((u) => u.accountType === "business" && has({ n: u.name, b: u.businessName || "", e: u.email }, q.q)).map((u) => { const h = calcHealth(rawRecords(u.email, "business")), hist = healthHistory(u.email); return { id: u.id, name: u.businessName || u.name, email: u.email, score: h.score, category: h.category, status: h.status, coverage: h.coverage, dataMonths: h.dataMonths, lastSaved: hist[0]?.at || null, history: hist.slice(0, 5), indicators: h.indicators.map((i) => ({ label: i.label, weight: i.weight, score: i.score ?? null })), missing: h.missing }; });
    const scored = rows.filter((r) => r.score != null), cats = {}; scored.forEach((r) => { cats[r.category] = (cats[r.category] || 0) + 1; });
    return L({ rows, total: rows.length, scored: scored.length, average: scored.length ? Math.round(scored.reduce((t, r) => t + r.score, 0) / scored.length) : null, categories: cats }); })()
};

export const migrationService = {
  list: () => live() ? request("/migrations") : (() => {
    let report = null, v2 = {};
    try { report = JSON.parse(localStorage.getItem("ledga.lastMigrationReport") || "null")?.report || null; } catch { /* no report */ }
    try { v2 = JSON.parse(localStorage.getItem("ledga.platform.v2") || "{}"); } catch { /* no V2 store */ }
    return L({
      report,
      quarantine: v2.quarantine || [],
      backupKey: "ledga.browser-backup.v1",
      dataSource: "browser-local"
    });
  })()
};
