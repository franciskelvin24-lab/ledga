// Role structure. This is UI gating only: a real backend must enforce authentication, roles and permissions server-side.
export const ROLES = { super_admin: "Super Admin", admin: "Administrator", finance_admin: "Finance Admin", support_admin: "Support Admin", readonly: "Read-only Admin" };
const ALL = Object.keys(ROLES);
export const PAGE_ACCESS = {
  dashboard: ALL, individuals: ["super_admin", "admin", "support_admin", "readonly"], businesses: ["super_admin", "admin", "support_admin", "readonly"], repayments: ["super_admin", "admin", "finance_admin", "readonly"], subscriptions: ["super_admin", "admin", "finance_admin", "readonly"], plans: ["super_admin", "admin", "finance_admin", "readonly"], health: ["super_admin", "admin", "finance_admin", "readonly"],
  transactions: ["super_admin", "admin", "finance_admin", "readonly"], payments: ["super_admin", "admin", "finance_admin", "readonly"], migration: ["super_admin", "admin", "finance_admin", "readonly"], analytics: ALL, settings: ["super_admin", "admin"], notifications: ALL,
  audit: ["super_admin", "admin", "readonly"], support: ["super_admin", "admin", "support_admin", "readonly"]
};
export const PERMISSIONS = { viewFinancial: ["super_admin", "admin", "finance_admin", "readonly"], editUsers: ["super_admin", "admin", "support_admin"], editPlans: ["super_admin", "finance_admin"], editSettings: ["super_admin", "admin"], editSupport: ["super_admin", "admin", "support_admin"] };
export const canView = (role, page) => PAGE_ACCESS[page]?.includes(role);
export const can = (role, perm) => PERMISSIONS[perm]?.includes(role);
const KEY = "ledga.admin.session";
export const getSession = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
export const setSession = (s) => sessionStorage.setItem(KEY, JSON.stringify(s));
export const clearSession = () => sessionStorage.removeItem(KEY);
