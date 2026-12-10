import { API_BASE_URL, signup } from "./api.js";
import { enableBusiness } from "./workspace.js";
import { createOrganisation, organisationsFor } from "./workspace.js";
import { redirectAuthenticatedUser, saveSession, validateEmail } from "./auth.js";

document.documentElement.dataset.apiBaseUrl = API_BASE_URL;
redirectAuthenticatedUser();

const formatNaira = (value) => `₦${Number(value).toLocaleString("en-NG")}`;
const query = new URLSearchParams(window.location.search);
const handoffValues = [
  ["income", "monthly income"],
  ["obligations", "current obligations"],
  ["proposed", "proposed payment"]
].filter(([key]) => query.has(key));
const handoff = document.querySelector("[data-calculator-handoff]");
if (handoffValues.length) {
  handoff.hidden = false;
  handoff.textContent = `We saved the numbers you calculated: ${handoffValues.map(([key, label]) => `${label} ${formatNaira(query.get(key))}`).join(" · ")}. Create an account to keep this plan.`;
}

const form = document.querySelector("#signup-form");
const bizFields = document.querySelector("[data-business-fields]");
const passwordToggle = document.querySelector("[data-password-toggle]");
passwordToggle?.addEventListener("click", () => {
  const password = form.elements.password;
  const show = password.type === "password";
  password.type = show ? "text" : "password";
  passwordToggle.textContent = show ? "Hide" : "Show";
});
form.elements.accountType.addEventListener("change", (e) => { bizFields.hidden = e.target.value !== "business"; });
const error = document.querySelector("[data-auth-error]");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.textContent = "";
  if (!form.reportValidity()) return;
  const details = Object.fromEntries(new FormData(form));
  if (!validateEmail(details.email)) {
    error.textContent = "Enter a valid email address.";
    return;
  }
  if (details.accountType === "business" && !details.businessName?.trim()) {
    error.textContent = "Enter your business name.";
    return;
  }
  try {
    const session = await signup(details);
    if (details.accountType === "business") {
      enableBusiness();
      if (!organisationsFor(details.email).length) {
        createOrganisation({ ownerEmail: details.email, name: details.businessName, phone: details.phone, industry: details.industry });
      }
      localStorage.setItem("ledga.activeDataStore", localStorage.getItem("ledga.activeDataStore") || "ledga.platform.v1");
    }
    saveSession(session);
    window.location.replace("dashboard.html");
  } catch (requestError) {
    error.textContent = requestError.message || "We could not create your account.";
  }
});
