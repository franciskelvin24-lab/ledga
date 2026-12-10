import { API_BASE_URL, login } from "./api.js";
import { redirectAuthenticatedUser, saveSession, validateEmail } from "./auth.js";
import { enableBusiness, setWorkspace, createOrganisation, organisationsFor } from "./workspace.js";

document.documentElement.dataset.apiBaseUrl = API_BASE_URL;
redirectAuthenticatedUser();

const form = document.querySelector("#login-form");
const error = document.querySelector("[data-auth-error]");
const passwordToggle = form.querySelector("[data-password-toggle]");
passwordToggle?.addEventListener("click", () => {
  const password = form.elements.password;
  const show = password.type === "password";
  password.type = show ? "text" : "password";
  passwordToggle.textContent = show ? "Hide" : "Show";
  passwordToggle.setAttribute("aria-label", `${show ? "Hide" : "Show"} password`);
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  error.textContent = "";
  if (!form.reportValidity()) return;
  const credentials = Object.fromEntries(new FormData(form));
  if (!validateEmail(credentials.email)) {
    error.textContent = "Enter a valid email address.";
    return;
  }
  try {
    const session = await login(credentials);
    if (credentials.entry === "business") {
      enableBusiness();
      setWorkspace("business");
      if (!organisationsFor(credentials.email).length) {
        createOrganisation({ ownerEmail: credentials.email, name: "My Business" });
      }
    } else {
      setWorkspace("personal");
    }
    saveSession(session);
    window.location.replace("dashboard.html");
  } catch (requestError) {
    error.textContent = requestError.message || "We could not sign you in.";
  }
});
