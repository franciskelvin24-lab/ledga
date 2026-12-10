// Central request handler for the future backend. Standard result: { data } or a thrown ApiError. Never falls back to mock data.
import { API_BASE_URL, DATA_MODE } from "./config.js";
import { getWorkspace } from "./workspace.js";
export class ApiError extends Error { constructor(message, status = 0) { super(message); this.status = status; } }
export const request = async (path, { method = "GET", body } = {}) => {
  if (DATA_MODE !== "api") throw new ApiError("API mode is off. Set DATA_MODE to \"api\" once the backend exists.");
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { method, headers: { "Content-Type": "application/json", "X-Workspace": getWorkspace() }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError("Cannot reach the server. Check your connection."); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.message || "Request failed.", res.status);
  return json.data;
};
