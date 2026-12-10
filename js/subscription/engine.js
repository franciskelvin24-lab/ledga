// Central subscription engine: the single source of subscription permissions for the customer site and the admin portal.
// Data lives in the shared platform store (js/platform.js). A backend replaces the store; these functions keep their shape.
import { PLANS } from "../config.js";
import { read, write, logEvent, paymentService } from "../platform.js";
import { FEATURES, PLAN_DEFS, BUSINESS_EQUIVALENT } from "./plans.js";
import { getWorkspace, getActiveOrganisation } from "../workspace.js";
export const SUBSCRIPTION_CONFIG = {
  ENFORCEMENT: "on",   // "off" disables all feature locking
  TEST_MODE: true,     // TEST-ONLY helpers (simulate verification/expiry). Set false in production.
  PERIOD_DAYS: 30,
  TRIAL_REMINDER_DAYS: [7, 3, 1]
};
const DAY = 864e5, now = () => new Date().toISOString(), LIVE = ["active", "trial"];
export const planIds = () => Object.keys(PLAN_DEFS);
export const getPlan = (id) => {
  const b = PLANS.find((p) => p.id === id), d = PLAN_DEFS[id]; if (!b || !d) return null; const cfg = read().planConfig || {}, chain = [];
  for (let x = id; x; x = PLAN_DEFS[x].inherits) chain.unshift(x);
  const feats = new Set(); chain.forEach((c) => { PLAN_DEFS[c].own.forEach((f) => feats.add(f)); Object.entries(cfg[c]?.features || {}).forEach(([f, v]) => (v ? feats.add(f) : feats.delete(f))); });
  const o = cfg[id] || {}, cat = d.category || "individual", price = o.price ?? b.price;
  return { id, name: b.name, price, currency: "NGN", period: "monthly", rank: planIds().filter((x) => (PLAN_DEFS[x].category || "individual") === cat).indexOf(id), categories: [cat], active: o.active !== false, features: [...feats], marketing: b.features, trial: !!d.trial, trialDays: o.trialDays ?? b.trialDays ?? null, userLimit: o.userLimit ?? b.userLimit ?? null, free: price === 0 && !d.trial };
};
export const plans = (cat) => planIds().map(getPlan).filter((p) => !cat || p.categories.includes(cat));
export const minPlans = (feature) => plans().filter((p) => p.features.includes(feature) && !p.trial);
export const categoryOf = (email) => read().users.find((u) => u.email === email)?.accountType || "individual";
const category = categoryOf;
export const activeWorkspaceCategory = (email) =>
  getWorkspace() === "business" ? "business" : "individual";
const activeSubscriptionOwner = (email) => {
  if (getWorkspace() !== "business") return email?.toLowerCase() || "";
  return getActiveOrganisation()?.id || `business:${email?.toLowerCase() || ""}`;
};
const subscriptionForActiveWorkspace = (email) => {
  const owner = activeSubscriptionOwner(email);
  return read().subscriptions.find((x) =>
    getWorkspace() === "business"
      ? (x.ownerWorkspaceId === owner || (!x.ownerWorkspaceId && x.userEmail === email?.toLowerCase()))
      : (x.ownerWorkspaceId === "personal" || (!x.ownerWorkspaceId && x.accountType !== "business"))
  );
};
export const effectiveStatus = (sub) => (sub.status === "active" && sub.expiresAt && Date.parse(sub.expiresAt) < Date.now() ? (sub.pendingChange ? "pending_payment" : sub.cancelAtPeriodEnd ? "cancelled" : "expired") : sub.status === "trial" && Date.parse(sub.expiresAt) < Date.now() ? "trial_expired" : sub.status);
const hist = (x, event) => x.history.push({ at: now(), event });
const applyDue = (email) => {
  const owner = activeSubscriptionOwner(email);
  const due = read().subscriptions.filter((x) =>
    LIVE.includes(x.status) && x.expiresAt && Date.parse(x.expiresAt) < Date.now() &&
    (getWorkspace() === "business"
      ? (x.ownerWorkspaceId === owner || (!x.ownerWorkspaceId && x.accountType === "business"))
      : (x.ownerWorkspaceId === "personal" || (!x.ownerWorkspaceId && x.accountType !== "business")))
  ); if (!due.length) return;
  write((s) => { s.subscriptions.filter((x) => due.some((d) => d.id === x.id)).forEach((x) => {
    if (x.status === "trial") { x.status = "trial_expired"; hist(x, "Free trial ended. Paid Business features locked. All records kept; no automatic charge."); }
    else if (x.pendingChange) { const to = x.pendingChange.planId, free = PLANS.find((p) => p.id === to)?.price === 0; hist(x, `Downgrade to ${to} applied.${free ? "" : " Renewal payment required."}`); x.planId = to; x.pendingChange = null; x.pendingUpgrade = null; x.paymentId = null; x.free = free; x.expiresAt = null; x.status = free ? "active" : "pending_payment"; }
    else { x.status = x.cancelAtPeriodEnd ? "cancelled" : "expired"; hist(x, `Paid period ended: ${x.status}. Paid features locked; records kept.`); }
  }); });
};
export const current = (email) => {
  applyDue(email);
  const ws = getWorkspace();
  const owner = activeSubscriptionOwner(email);
  const subs = read().subscriptions.filter((x) =>
    ws === "business"
      ? (x.ownerWorkspaceId === owner || (!x.ownerWorkspaceId && x.accountType === "business"))
      : (x.ownerWorkspaceId === "personal" || (!x.ownerWorkspaceId && x.accountType !== "business"))
  );
  return subs.find((x) => LIVE.includes(x.status)) || subs[0] || null;
};
export const access = (email) => {
  const sub = email ? current(email) : null, cat = activeWorkspaceCategory(email), plan = sub && LIVE.includes(sub.status) ? getPlan(sub.planId) : null, st = getPlan("starter"), feats = new Set();
  if (plan && plan.categories.includes(cat)) plan.features.forEach((f) => feats.add(f));
  else if (cat === "individual" && st.active && sub?.status !== "suspended") st.features.forEach((f) => feats.add(f)); // free Starter baseline (individual only)
  return { sub, plan, status: sub ? effectiveStatus(sub) : "none", features: feats, category: cat };
};
export const ensureStarter = (email) => {
  email = (email || "").toLowerCase().trim();
  if (!email || getWorkspace() !== "personal") return;
  if (read().subscriptions.some((x) => x.userEmail === email && (x.ownerWorkspaceId === "personal" || !x.ownerWorkspaceId))) return;
  write((s) => { s.subscriptions.unshift({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, userEmail: email, ownerWorkspaceId: "personal", accountType: "individual", planId: "starter", status: "active", free: true, paymentId: null, requestedAt: now(), startedAt: now(), expiresAt: null, pendingChange: null, pendingUpgrade: null, cancelAtPeriodEnd: false, history: [{ at: now(), event: "Starter activated (free, no payment)" }] }); });
  logEvent("subscription_started_free", "Free Starter activated", { actor: email });
};
function sessionEmailSafe() { try { return JSON.parse(localStorage.getItem("solva.session"))?.user?.email?.toLowerCase() || ""; } catch { return ""; } }
// The one permission check every page and service uses. Individual-area features map to business equivalents for business accounts.
export const check = (feature, email) => {
  if (SUBSCRIPTION_CONFIG.ENFORCEMENT === "off") return { allowed: true };
  const e = email ?? sessionEmailSafe(), a = access(e), f = a.category === "business" && !feature.startsWith("business_") ? BUSINESS_EQUIVALENT[feature] || feature : feature;
  if (!FEATURES[f]?.gated || a.features.has(f)) return { allowed: true };
  const min = minPlans(f), biz = a.category === "business";
  const why = a.status === "trial_expired" ? "Your free trial has ended." : ["pending_payment", "awaiting_verification"].includes(a.status) ? "Your payment has not been verified yet." : a.status === "expired" ? "Your subscription has expired." : a.status === "cancelled" ? "Your subscription was cancelled." : biz && a.status === "none" ? "Start your free trial or choose a plan." : "Your plan does not include this feature.";
  return { allowed: false, feature: f, reason: why, minPlans: min.map((p) => p.name), minPlanId: min[0]?.id, message: `${FEATURES[f].name} is locked. ${why} It is available on ${min.map((p) => p.name).join(" and ")}.` };
};
// ---- Business free trial (client-side demonstration of the rules; the backend must enforce eligibility and expiry).
export const trialInfo = (email) => {
  email = (email || "").toLowerCase();
  if (getWorkspace() !== "business") return { applicable: false };
  const owner = activeSubscriptionOwner(email);
  const u = read().users.find((x) => x.email === email);
  const sub = read().subscriptions.find((x) => x.ownerWorkspaceId === owner || (!x.ownerWorkspaceId && x.accountType === "business" && x.userEmail === email));
  const eff = sub ? effectiveStatus(sub) : "none", tp = getPlan("business_starter_trial"), onTrial = sub?.planId === "business_starter_trial";
  const used = sub?.trialStartedAt || u?.trialStartedAt;
  return { applicable: true, days: tp.trialDays, used: !!used, eligible: !used && tp.active && !(sub && LIVE.includes(sub.status)), active: eff === "trial", expired: onTrial && eff === "trial_expired", daysLeft: eff === "trial" ? Math.max(0, Math.ceil((Date.parse(sub.expiresAt) - Date.now()) / DAY)) : 0, startedAt: used || null, expiresAt: onTrial ? sub.expiresAt : null };
};
export const startTrial = (email) => {
  email = email.toLowerCase(); const t = trialInfo(email), tp = getPlan("business_starter_trial");
  if (!t.applicable) return { ok: false, message: "Free trials are for business accounts." }; if (!t.eligible) return { ok: false, message: t.used ? "This business has already used its free trial." : "A trial cannot be started right now." };
  const start = new Date(), end = new Date(start.getTime() + tp.trialDays * DAY);
  const owner = activeSubscriptionOwner(email);
  write((s) => { const u = s.users.find((x) => x.email === email); if (u) u.trialStartedAt = start.toISOString(); const x = s.subscriptions.find((y) => y.ownerWorkspaceId === owner || (!y.ownerWorkspaceId && y.accountType === "business" && y.userEmail === email));
    const rec = { planId: "business_starter_trial", status: "trial", free: false, paymentId: null, ownerWorkspaceId: owner, accountType: "business", trialStartedAt: start.toISOString(), startedAt: start.toISOString(), expiresAt: end.toISOString(), pendingChange: null, pendingUpgrade: null, remindersSent: [] };
    if (x) { Object.assign(x, rec); hist(x, `Free trial started (${tp.trialDays} days)`); } else s.subscriptions.unshift({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, userEmail: email, accountType: "business", requestedAt: start.toISOString(), cancelAtPeriodEnd: false, history: [{ at: start.toISOString(), event: `Free trial started (${tp.trialDays} days)` }], ...rec }); });
  logEvent("business_trial_started", `Business free trial started (${tp.trialDays} days)`, { actor: email, notify: true, category: "subscription" }); return { ok: true, message: `Your ${tp.trialDays}-day free trial has started. It ends on ${end.toISOString().slice(0, 10)}.` };
};
// Reminders created when the app is opened. Frontend-only timers are NOT reliable: the backend must schedule real notifications.
export const checkTrialReminders = (email) => { email = (email || "").toLowerCase(); const t = trialInfo(email); if (!t.applicable) return; const owner = activeSubscriptionOwner(email); const sub = read().subscriptions.find((x) => x.ownerWorkspaceId === owner && x.planId === "business_starter_trial"); if (!sub?.expiresAt) return;
  const sent = sub.remindersSent || [], todo = []; if (t.active) SUBSCRIPTION_CONFIG.TRIAL_REMINDER_DAYS.forEach((m) => { if (t.daysLeft <= m && !sent.includes(m)) todo.push(m); }); else if (t.expired && !sent.includes(0)) todo.push(0); if (!todo.length) return;
  write((s) => { const x = s.subscriptions.find((y) => y.id === sub.id); x.remindersSent = [...sent, ...todo]; });
  logEvent("business_trial_reminder", todo.includes(0) ? "Your free trial has ended" : `Your free trial ends in ${t.daysLeft} day(s)`, { actor: email, notify: true, category: "subscription" }); };
export const userLimit = (email) => { const a = access(email); return a.plan?.userLimit ?? 0; };
// ---- Purchases
export const requestPlan = (email, planId) => {
  email = email.toLowerCase(); const plan = getPlan(planId), cat = activeWorkspaceCategory(email), sub = current(email), date = (iso) => String(iso).slice(0, 10);
  if (!plan || !plan.active) return { ok: false, message: "This plan is not currently available." };
  if (!plan.categories.includes(cat)) return { ok: false, message: `${plan.name} is not offered to ${cat} accounts.` };
  if (plan.trial) return startTrial(email);
  const liveSub = LIVE.includes(sub?.status), paidActive = sub?.status === "active" && !sub.free;
  if (plan.free) {
    if (paidActive) { write((s) => { const x = s.subscriptions.find((y) => y.id === sub.id); x.pendingChange = { planId, effectiveAt: x.expiresAt }; x.pendingUpgrade = null; hist(x, `Downgrade to ${plan.name} scheduled for ${date(x.expiresAt)}`); }); logEvent("subscription_downgrade_scheduled", `Downgrade to ${plan.name} scheduled`, { actor: email, notify: true, category: "subscription" });
      return { ok: true, kind: "downgrade", message: `Downgrade to Starter is scheduled for ${date(sub.expiresAt)}. You keep your paid features until then. Your records are kept; features not in Starter will be locked afterwards.` }; }
    if (sub?.status === "active" && sub.free) return { ok: false, message: "Starter is already active (free)." };
    write((s) => { const x = sub ? s.subscriptions.find((y) => y.id === sub.id) : null; if (x) { x.planId = "starter"; x.status = "active"; x.free = true; x.paymentId = null; x.expiresAt = null; x.pendingUpgrade = null; hist(x, "Starter activated (free, no payment)"); } }); if (!sub) ensureStarter(email);
    return { ok: true, kind: "free", message: "Starter is active. It is free and needs no payment." };
  }
  if (sub?.status === "active" && sub.planId === planId) return { ok: false, message: "You are already on this plan." };
  if (read().payments.some((p) => p.userEmail === email && p.status === "awaiting_verification")) return { ok: false, message: "A payment is still awaiting verification. Please wait for it to be verified before starting another payment." };
  if (paidActive && plan.rank < getPlan(sub.planId).rank) { write((s) => { const x = s.subscriptions.find((y) => y.id === sub.id); x.pendingChange = { planId, effectiveAt: x.expiresAt }; hist(x, `Downgrade to ${plan.name} scheduled for ${date(x.expiresAt)}`); }); logEvent("subscription_downgrade_scheduled", `Downgrade to ${plan.name} scheduled`, { actor: email, notify: true, category: "subscription" });
    return { ok: true, kind: "downgrade", message: `Downgrade to ${plan.name} is scheduled for ${date(sub.expiresAt)}. You keep ${getPlan(sub.planId).name} features until then. Records are kept.` }; }
  const pid = paymentService.recordAttempt({ userEmail: email, planId, amount: plan.price, currency: plan.currency, provider: "flutterwave" });
  const ownerWorkspaceId = getWorkspace() === "business" ? activeSubscriptionOwner(email) : "personal";
  write((s) => { const x = sub ? s.subscriptions.find((y) => y.id === sub.id) : null;
    if (x && liveSub) { x.pendingUpgrade = { planId, paymentId: pid }; x.pendingChange = null; hist(x, `${x.status === "trial" ? "Upgrade from trial" : "Upgrade"} to ${plan.name} requested; awaiting verified payment`); }
    else if (x) { x.planId = planId; x.paymentId = pid; x.status = "pending_payment"; x.free = false; x.expiresAt = null; x.pendingUpgrade = null; hist(x, `Plan requested: ${plan.name}; awaiting verified payment`); }
    else s.subscriptions.unshift({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, userEmail: email, ownerWorkspaceId, accountType: cat, planId, status: "pending_payment", free: false, paymentId: pid, requestedAt: now(), startedAt: null, expiresAt: null, pendingChange: null, pendingUpgrade: null, cancelAtPeriodEnd: false, history: [{ at: now(), event: `Plan requested: ${plan.name}; awaiting verified payment` }] }); });
  logEvent("subscription_requested", `Subscription requested: ${plan.name} (awaiting verified payment)`, { actor: email, notify: true, category: "subscription" });
  return { ok: true, kind: liveSub ? "upgrade" : "new", paymentId: pid, message: `${plan.name} requested. It unlocks only after LEDGA verifies the payment.` };
};
// What the browser reported from checkout. Updates payment and subscription status but NEVER activates a paid plan.
export const recordCheckoutResult = (email, paymentId, outcome, details) => {
  const status = paymentService.recordBrowserCallback(paymentId, outcome, details); email = email.toLowerCase(); const sub = read().subscriptions.find((x) => x.userEmail === email && (x.paymentId === paymentId || x.pendingUpgrade?.paymentId === paymentId)); if (!sub) return status;
  write((s) => { const x = s.subscriptions.find((y) => y.id === sub.id), up = x.pendingUpgrade?.paymentId === paymentId;
    if (status === "awaiting_verification") { if (!up) x.status = "awaiting_verification"; hist(x, "Checkout reported success. Awaiting verification by LEDGA."); }
    else if (status === "failed") { if (up) x.pendingUpgrade = null; else x.status = "payment_failed"; hist(x, "Payment failed or did not match the expected amount."); }
    else if (status === "cancelled") hist(x, "Checkout closed without payment."); });
  logEvent("payment_browser_result", `Checkout result: ${status} (not verified)`, { actor: email, notify: status !== "cancelled", category: "payment" }); return status;
};
export const cancel = (email) => { const sub = current(email.toLowerCase()); if (sub?.status !== "active" || sub.free) return { ok: false, message: "Only paid subscriptions can be cancelled." };
  write((s) => { const x = s.subscriptions.find((y) => y.id === sub.id); x.cancelAtPeriodEnd = true; x.pendingChange = null; hist(x, "Cancellation requested; access continues until the period ends"); }); logEvent("subscription_cancel_requested", "Subscription cancellation requested", { actor: email, notify: true, category: "subscription" }); return { ok: true, message: `Cancellation recorded. You keep access until ${String(sub.expiresAt).slice(0, 10)}.` }; };
// TEST-ONLY helpers (SUBSCRIPTION_CONFIG.TEST_MODE). Payments verified this way carry test:true and are excluded from revenue.
export const testVerify = (email) => {
  if (!SUBSCRIPTION_CONFIG.TEST_MODE) return { ok: false, message: "Test mode is off." }; email = email.toLowerCase(); const sub = current(email), pid = sub?.pendingUpgrade?.paymentId || (["pending_payment", "awaiting_verification", "payment_failed"].includes(sub?.status) ? sub.paymentId : null);
  if (!pid) return { ok: false, message: "No pending payment to verify." };
  write((s) => { const p = s.payments.find((x) => x.id === pid); p.status = "verified"; p.test = true; p.updatedAt = now(); const x = s.subscriptions.find((y) => y.id === sub.id); x.planId = x.pendingUpgrade?.planId || x.planId; x.free = false; x.pendingUpgrade = null; x.pendingChange = null; x.status = "active"; x.startedAt = x.startedAt || now(); x.expiresAt = new Date(Date.now() + SUBSCRIPTION_CONFIG.PERIOD_DAYS * DAY).toISOString(); hist(x, `Activated: ${getPlan(x.planId).name} (TEST verification)`); });
  logEvent("subscription_activated_test", "Subscription activated (TEST verification)", { actor: email, notify: true, category: "subscription" }); return { ok: true };
};
export const testSetExpiry = (email, iso) => { if (!SUBSCRIPTION_CONFIG.TEST_MODE) return; const sub = current(email.toLowerCase()); if (sub) write((s) => { const x = s.subscriptions.find((y) => y.id === sub.id); x.expiresAt = iso; hist(x, `Expiry set to ${iso.slice(0, 10)} (TEST)`); }); };
// Admin plan management. Every change is recorded in planChanges and the audit log by the caller.
export const updatePlanConfig = (planId, patch, by) => write((s) => { s.planConfig ??= {}; s.planChanges ??= []; const c = (s.planConfig[planId] ??= {}); if (patch.feature) { c.features ??= {}; c.features[patch.feature.id] = patch.feature.on; } else Object.assign(c, patch); s.planChanges.unshift({ at: now(), by, planId, change: JSON.stringify(patch) }); });
