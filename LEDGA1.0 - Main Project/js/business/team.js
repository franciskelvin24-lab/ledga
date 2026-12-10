// Business team management (frontend demonstration). Invitations here are records only: real invitations, sign-in and role
// enforcement require the backend. Members must never be able to open another business's records.
import { read, write, logEvent } from "../platform.js";
import { check, userLimit } from "../subscription/engine.js";
export const TEAM_ROLES = ["Business Administrator", "Finance Manager", "Staff Member", "Read-only Member"];
export const members = (owner) => read().teams?.[owner] || [];
export const invite = ({ owner, email, role }) => {
  email = (email || "").trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  const limit = userLimit(owner), used = 1 + members(owner).length;
  if (members(owner).some((m) => m.email === email) || email === owner) return { ok: false, message: "That person is already on the team." };
  if (used >= limit) return { ok: false, message: `Your plan allows ${limit} authorised user(s) including the owner. Upgrade to add more.` };
  const r = check("business_role_permissions").allowed && TEAM_ROLES.includes(role) ? role : "Staff Member";
  write((s) => { (s.teams[owner] ??= []).push({ id: `${Date.now()}`, email, role: r, status: "invited", invitedAt: new Date().toISOString() }); }); logEvent("team_member_invited", `Team member invited (${r})`, { actor: owner, notify: true, category: "account" });
  return { ok: true, message: `Invitation recorded for ${email} as ${r}. Email delivery needs the backend.` };
};
export const setRole = (owner, id, role) => { if (!check("business_role_permissions").allowed || !TEAM_ROLES.includes(role)) return { ok: false, message: "Role changes need Business Pro." }; write((s) => { const m = s.teams[owner]?.find((x) => x.id === id); if (m) m.role = role; }); logEvent("team_role_changed", `Team role changed to ${role}`, { actor: owner }); return { ok: true }; };
export const remove = (owner, id) => { write((s) => { s.teams[owner] = (s.teams[owner] || []).filter((x) => x.id !== id); }); logEvent("team_member_removed", "Team member removed", { actor: owner }); };
