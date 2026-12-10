// Workspace context: every record read/write is scoped to the active workspace id ("personal" | "business").
const ACTIVE = "solva.workspace";
const ENABLED = "solva.workspaces";
const ORGANISATIONS = "ledga.organisations.v2";
const ACTIVE_ORGANISATION = "ledga.activeOrganisation";
let override = null;
export const WORKSPACES = { personal: "Personal", business: "Business" };
export const enabledWorkspaces = () => { try { return JSON.parse(localStorage.getItem(ENABLED)) || ["personal"]; } catch { return ["personal"]; } };
export const enableBusiness = () => localStorage.setItem(ENABLED, JSON.stringify([...new Set([...enabledWorkspaces(), "business"])]));
export const getWorkspace = () => override ?? (enabledWorkspaces().includes(localStorage.getItem(ACTIVE)) ? localStorage.getItem(ACTIVE) : "personal");
export const setWorkspace = (id) => localStorage.setItem(ACTIVE, id);
// Run synchronous API calls against another workspace (used by the business overview). Calls must start inside fn.
export const inWorkspace = (id, fn) => { override = id; try { return fn(); } finally { override = null; } };

export const organisationsFor = (email) => {
  try {
    const all = JSON.parse(localStorage.getItem(ORGANISATIONS)) || [];
    return all.filter((org) => org.ownerEmail === email?.toLowerCase() ||
      (org.members || []).some((member) => member.email === email?.toLowerCase()));
  } catch { return []; }
};

export const createOrganisation = ({ ownerEmail, name, phone = "", industry = "" }) => {
  const email = ownerEmail?.toLowerCase().trim() || "";
  if (!email || !name?.trim()) return { ok: false, message: "Owner and organisation name are required." };
  let all = [];
  try { all = JSON.parse(localStorage.getItem(ORGANISATIONS)) || []; } catch { /* fresh store */ }
  const org = {
    id: globalThis.crypto?.randomUUID?.() || `org-${Date.now()}`,
    name: name.trim(),
    ownerEmail: email,
    phone: phone.trim(),
    industry: industry.trim(),
    status: "active",
    createdAt: new Date().toISOString(),
    members: [{ email, role: "Owner", status: "active" }]
  };
  all.push(org);
  localStorage.setItem(ORGANISATIONS, JSON.stringify(all));
  enableBusiness();
  setWorkspace("business");
  localStorage.setItem(ACTIVE_ORGANISATION, org.id);
  return { ok: true, organisation: org };
};

export const getActiveOrganisation = () => {
  try { return JSON.parse(localStorage.getItem(ORGANISATIONS) || "[]").find((org) => org.id === localStorage.getItem(ACTIVE_ORGANISATION)) || null; } catch { return null; }
};
