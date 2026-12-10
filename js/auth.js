const SESSION_KEY = "solva.session";

export const isLoggedIn = () => Boolean(localStorage.getItem(SESSION_KEY));

export const saveSession = (session) => {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const clearSession = () => localStorage.removeItem(SESSION_KEY);

export const protectPage = () => {
  if (!isLoggedIn()) {
    window.location.replace("login.html");
    return false;
  }
  // Backend integration point: validate the stored token with the API before granting access.
  document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", () => {
      clearSession();
      window.location.replace("login.html");
    });
  });
  return true;
};

export const redirectAuthenticatedUser = () => {
  if (isLoggedIn()) window.location.replace("dashboard.html");
};

export const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
