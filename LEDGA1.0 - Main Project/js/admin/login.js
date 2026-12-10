import { ROLES, setSession } from "./roles.js";
import { auditLogService } from "./services.js";
const f = document.getElementById("f");
f.elements.role.innerHTML = Object.entries(ROLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
f.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = f.elements.email.value.trim(), pw = f.elements.password.value;
  if (!/^\S+@\S+\.\S+$/.test(email) || pw.length < 8) { document.getElementById("err").textContent = "Enter a valid email and a password of at least 8 characters."; return; }
  setSession({ email, name: email.split("@")[0].replace(/\b\w/g, (c) => c.toUpperCase()), role: f.elements.role.value, demo: true });
  await auditLogService.record("Admin login", "session");
  location.href = "admin.html#/dashboard";
});
