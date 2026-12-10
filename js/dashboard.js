import { API_BASE_URL } from "./config.js";
import { getDebts, getIncomes, getExpenses, getPayments, getCalendarEntries } from "./api.js";
import { protectPage } from "./auth.js";

document.documentElement.dataset.apiBaseUrl = API_BASE_URL;

const formatNaira = (value) => `₦${value.toLocaleString("en-NG")}`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const loading = '<div class="state-message state-loading"><span class="loading-spinner" aria-hidden="true"></span>Loading records…</div>';
const showState = (element, type, message) => {
  element.innerHTML = type === "loading" ? loading : `<p class="state-message${type === "error" ? " state-error" : ""}" ${type === "error" ? 'role="alert"' : ""}>${message}</p>`;
};
const renderPaymentList = (element, items, emptyMessage) => {
  if (!items.length) {
    showState(element, "empty", emptyMessage);
    return;
  }
  element.innerHTML = items.map((item) => `<article class="record-card"><div class="record-main"><div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.type)}</p></div><strong>${formatNaira(Number(item.amount))}</strong></div><div class="record-values"><div><span>Date</span><strong>${escapeHtml(item.date)}</strong></div></div></article>`).join("");
};

if (protectPage()) {
  const paymentsList = document.querySelector("[data-payments-list]");
  const calendarList = document.querySelector("[data-calendar-list]");
  showState(paymentsList, "loading");
  showState(calendarList, "loading");
  try {
    const [debts, incomes, expenses, payments, calendar] = await Promise.all([getDebts(), getIncomes(), getExpenses(), getPayments(), getCalendarEntries()]);
    document.querySelector('[data-total="debt"]').textContent = formatNaira(debts.reduce((sum, item) => sum + Number(item.balance), 0));
    document.querySelector('[data-total="income"]').textContent = formatNaira(incomes.reduce((sum, item) => sum + Number(item.amount), 0));
    document.querySelector('[data-total="expenses"]').textContent = formatNaira(expenses.reduce((sum, item) => sum + Number(item.amount), 0));
    document.querySelector('[data-total="payments"]').textContent = formatNaira(debts.reduce((sum, item) => sum + Number(item.monthlyPayment), 0));
    renderPaymentList(paymentsList, payments, "No payments yet. Add a debt or expense to build your payment list.");
    renderPaymentList(calendarList, calendar, "Your calendar is clear. Add a debt or expense with a due date.");
  } catch (error) {
    showState(paymentsList, "error", "We could not load payments. Please try again.");
    showState(calendarList, "error", "We could not load calendar entries. Please try again.");
  }
}
