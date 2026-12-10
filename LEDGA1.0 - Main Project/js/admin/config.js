// Central admin configuration. "local" reads the shared browser store (js/platform.js). Set "api" when the backend exists.
export const ADMIN_CONFIG = {
  DATA_SOURCE: "local",
  // Public base URL only. Never put secrets or private keys in frontend files.
  API_BASE_URL: (typeof window !== "undefined" && window.LEDGA_ENV?.API_BASE_URL) || "/api/admin"
};
