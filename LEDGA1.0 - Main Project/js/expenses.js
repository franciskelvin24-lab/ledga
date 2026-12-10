import { API_BASE_URL } from "./config.js";
import { protectPage } from "./auth.js";
import { initializeRecordsPage } from "./records.js";

document.documentElement.dataset.apiBaseUrl = API_BASE_URL;
if (protectPage()) initializeRecordsPage("expenses");
