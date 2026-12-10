import { ADMIN_CONFIG } from "./config.js";
export class ApiError extends Error { constructor(message, status = 0) { super(message); this.status = status; } }
// Expected response: { data, meta? }. Expected error: { message } with an HTTP status. Auth is a server session/cookie (credentials: include).
export const request = async (path, { method = "GET", body } = {}) => {
  let res;
  try { res = await fetch(`${ADMIN_CONFIG.API_BASE_URL}${path}`, { method, credentials: "include", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new ApiError("Cannot reach the server. Check your connection."); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.message || "Request failed.", res.status);
  return json.data;
};
export const qs = (o = {}) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== "" && v != null)).toString();
