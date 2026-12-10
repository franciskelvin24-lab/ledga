import { getDebts, addDebt, updateDebt, deleteDebt, getIncomes, addIncome, updateIncome, deleteIncome, getExpenses, addExpense, updateExpense, deleteExpense, getRepayments, addRepayment, updateRepayment, deleteRepayment, getReceivables, addReceivable, updateReceivable, deleteReceivable, getPayables, addPayable, updatePayable, deletePayable, getBudgets, addBudget, updateBudget, deleteBudget, getGoals, addGoal, updateGoal, deleteGoal } from "./api.js";

const currency = (amount) => `₦${Number(amount).toLocaleString("en-NG")}`;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

const resources = {
  debts: {
    fields: [
      { name: "lender", label: "Lender name", type: "text", required: true },
      { name: "balance", label: "Outstanding balance", type: "number", min: "0", step: "0.01", required: true },
      { name: "accruedInterest", label: "Accrued interest", type: "number", min: "0", step: "0.01" },
      { name: "fees", label: "Fees", type: "number", min: "0", step: "0.01" },
      { name: "monthlyPayment", label: "Monthly payment", type: "number", min: "0", step: "0.01", required: true },
      { name: "dueDate", label: "Next due date", type: "date", required: true },
      { name: "maturityDate", label: "Maturity date (optional)", type: "date" },
      { name: "direction", label: "Direction", type: "select", options: ["I owe", "Owed to me"] },
      { name: "kind", label: "Type", type: "select", options: ["Personal loan", "Business loan", "Informal debt", "Formal debt"] },
      { name: "repaymentFrequency", label: "Repayment frequency", type: "select", options: ["Weekly", "Biweekly", "Monthly", "Quarterly", "Annual"] },
      { name: "interestMethod", label: "Interest calculation method", type: "select", options: ["Not recorded", "Simple interest", "Reducing balance", "Fixed instalment"] },
      { name: "loanDate", label: "Loan date (optional)", type: "date" },
      { name: "originalAmount", label: "Original amount borrowed (optional)", type: "number", min: "0", step: "0.01" },
      { name: "interestRate", label: "Interest rate (% a year, optional)", type: "number", min: "0", step: "0.1" },
      { name: "testRecord", label: "Mark as test record (excluded from financial totals)", type: "checkbox" }
    ],
    title: (record) => record.lender,
    subtitle: "Debt account",
    values: (record) => [["Balance", currency(record.balance)], ["Monthly payment", currency(record.monthlyPayment)], ["Principal / original", currency(record.originalAmount || 0)], ["Interest", record.accruedInterest ? currency(record.accruedInterest) : record.interestRate ? `${record.interestRate}% a year` : "Not set"], ["Fees", currency(record.fees || 0)], ["Due date", record.dueDate], ["Maturity", record.maturityDate || "—"], ["Frequency", record.repaymentFrequency || "—"], ["Method", record.interestMethod || "Not recorded"], ["Type", record.kind || "—"], ["Direction", record.direction || "I owe"]],
    empty: "Add your first debt to start building your financial picture.",
    get: getDebts,
    methods: [addDebt, updateDebt, deleteDebt]
  },
  incomes: {
    fields: [
      { name: "source", label: "Income source", type: "text", required: true },
      { name: "amount", label: "Amount", type: "number", min: "0", step: "0.01", required: true },
      { name: "frequency", label: "Frequency", type: "select", options: ["Weekly", "Biweekly", "Monthly", "Irregular"], required: true },
      { name: "nextDate", label: "Next expected date", type: "date", required: true },
      { name: "category", label: "Category", type: "select", options: ["Salary", "Business", "Gift", "Other"] },
      { name: "date", label: "Date received / start date (optional)", type: "date" },
      { name: "testRecord", label: "Mark as test record (excluded from financial totals)", type: "checkbox" }
    ],
    title: (record) => record.source,
    subtitle: "Income source",
    values: (record) => [["Amount", currency(record.amount)], ["Frequency", record.frequency], ["Next date", record.nextDate], ["Category", record.category || "—"]],
    empty: "Add your first income source to understand your monthly cash flow.",
    get: getIncomes,
    methods: [addIncome, updateIncome, deleteIncome]
  },
  expenses: {
    fields: [
      { name: "name", label: "Expense name", type: "text", required: true },
      { name: "amount", label: "Amount", type: "number", min: "0", step: "0.01", required: true },
      { name: "frequency", label: "Frequency", type: "select", options: ["Weekly", "Monthly", "Quarterly", "Annual", "One-time"], required: true },
      { name: "dueDate", label: "Next due date", type: "date", required: true },
      { name: "category", label: "Category", type: "select", options: ["Housing", "Food", "Transport", "Utilities", "Education", "Other"] },
      { name: "date", label: "Date paid / start date (optional)", type: "date" },
      { name: "testRecord", label: "Mark as test record (excluded from financial totals)", type: "checkbox" }
    ],
    title: (record) => record.name,
    subtitle: "Expense",
    values: (record) => [["Amount", currency(record.amount)], ["Frequency", record.frequency], ["Due date", record.dueDate], ["Category", record.category || "—"]],
    empty: "Add your first expense to see how it fits into your financial picture.",
    get: getExpenses,
    methods: [addExpense, updateExpense, deleteExpense]
  }
  ,repayments: {
    fields: [
      { name: "debtId", label: "Debt", type: "select", options: [], required: true },
      { name: "amount", label: "Amount paid", type: "number", min: "0", step: "0.01", required: true },
      { name: "date", label: "Date paid", type: "date", required: true },
      { name: "note", label: "Note (optional)", type: "text" }
    ],
    title: (record) => record.debtName,
    subtitle: "Repayment",
    values: (record) => [["Amount", currency(record.amount)], ["Date", record.date], ["Note", record.note || "—"]],
    empty: "Log a payment to build your repayment history.",
    get: getRepayments,
    methods: [addRepayment, updateRepayment, deleteRepayment],
    prepare: async () => { resources.repayments.fields[0].options = (await getDebts()).map((debt) => [debt.id, debt.lender]); }
  }
  ,receivables: {
    noun: "receivable", nounA: "a receivable",
    fields: [
      { name: "customer", label: "Customer", type: "text", required: true },
      { name: "amount", label: "Amount owed", type: "number", min: "0", step: "0.01", required: true },
      { name: "paidAmount", label: "Amount received so far (updates the payment history)", type: "number", min: "0", step: "0.01" },
      { name: "dueDate", label: "Payment deadline", type: "date", required: true },
      { name: "note", label: "Note (optional)", type: "text" }
    ],
    title: (record) => record.customer, subtitle: "Customer receivable",
    values: (record) => { const out = Math.max(0, record.amount - Number(record.paidAmount || 0)); return [["Outstanding", currency(out)], ["Amount", currency(record.amount)], ["Received", currency(record.paidAmount || 0)], ["Due", record.dueDate], ["Status", out === 0 ? "Paid" : record.dueDate < new Date().toISOString().slice(0, 10) ? "Overdue" : "Open"], ["Payments", (record.paymentHistory || []).map((h) => `${h.at}: ${currency(h.amount)}`).join("; ") || "None"]]; },
    empty: "No receivables yet. Record customers who owe your business money.", get: getReceivables, methods: [addReceivable, updateReceivable, deleteReceivable]
  },
  payables: {
    noun: "payable", nounA: "a payable",
    fields: [
      { name: "supplier", label: "Supplier or creditor", type: "text", required: true },
      { name: "amount", label: "Amount owed", type: "number", min: "0", step: "0.01", required: true },
      { name: "paidAmount", label: "Amount paid so far (updates the payment history)", type: "number", min: "0", step: "0.01" },
      { name: "dueDate", label: "Payment deadline", type: "date", required: true },
      { name: "note", label: "Note (optional)", type: "text" }
    ],
    title: (record) => record.supplier, subtitle: "Supplier payable",
    values: (record) => { const out = Math.max(0, record.amount - Number(record.paidAmount || 0)); return [["Outstanding", currency(out)], ["Amount", currency(record.amount)], ["Paid", currency(record.paidAmount || 0)], ["Due", record.dueDate], ["Status", out === 0 ? "Paid" : record.dueDate < new Date().toISOString().slice(0, 10) ? "Overdue" : "Open"], ["Payments", (record.paymentHistory || []).map((h) => `${h.at}: ${currency(h.amount)}`).join("; ") || "None"]]; },
    empty: "No payables yet. Record supplier obligations and other business debts.", get: getPayables, methods: [addPayable, updatePayable, deletePayable]
  },
  budgets: {
    noun: "budget", nounA: "a budget",
    fields: [
      { name: "name", label: "Budget name", type: "text", required: true },
      { name: "category", label: "Expense category (optional)", type: "select", options: ["Housing", "Food", "Transport", "Utilities", "Education", "Other"] },
      { name: "amount", label: "Monthly budget", type: "number", min: "0", step: "0.01", required: true }
    ],
    title: (record) => record.name, subtitle: "Monthly budget", values: (record) => [["Monthly budget", currency(record.amount)], ["Category", record.category || "All expenses"]],
    empty: "No budgets yet. Set a monthly spending budget.", get: getBudgets, methods: [addBudget, updateBudget, deleteBudget]
  },
  goals: {
    noun: "goal", nounA: "a goal",
    fields: [
      { name: "name", label: "Goal", type: "text", required: true },
      { name: "target", label: "Target amount", type: "number", min: "0", step: "0.01", required: true },
      { name: "saved", label: "Progress so far", type: "number", min: "0", step: "0.01" },
      { name: "deadline", label: "Target date (optional)", type: "date" }
    ],
    title: (record) => record.name, subtitle: "Financial goal", values: (record) => [["Target", currency(record.target)], ["Progress", `${record.target ? Math.min(100, Math.round((Number(record.saved || 0) / record.target) * 100)) : 0}%`], ["Target date", record.deadline || "None"]],
    empty: "No goals yet. Set a financial goal for the business.", get: getGoals, methods: [addGoal, updateGoal, deleteGoal]
  }

};

const loadingMarkup = '<div class="state-message state-loading"><span class="loading-spinner" aria-hidden="true"></span>Loading your records…</div>';

export const initializeRecordsPage = async (resourceName, root = document) => {
  const resource = resources[resourceName];
  const list = root.querySelector("[data-record-list]");
  const form = root.querySelector("[data-record-form]");
  const formError = root.querySelector("[data-form-error]");
  const formHeading = root.querySelector("[data-form-heading]");
  const submitButton = form.querySelector('[type="submit"]');
  const cancelButton = form.querySelector("[data-cancel-edit]");
  const search = root.querySelector("[data-search]");
  let records = [];
  let editingId = null;

  const renderFormFields = () => {
    form.querySelector("[data-form-fields]").innerHTML = resource.fields.map((field) => {
      const required = field.required ? "required" : "";
      if (field.type === "checkbox") {
        return `<label><input name="${field.name}" type="checkbox"> ${field.label}</label>`;
      }
      if (field.type === "select") {
        return `<label>${field.label}<select name="${field.name}" ${required}><option value="">Choose one</option>${field.options.map((option) => { const [value, text] = Array.isArray(option) ? option : [option, option]; return `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`; }).join("")}</select></label>`;
      }
      const min = field.min !== undefined ? `min="${field.min}"` : "";
      const step = field.step ? `step="${field.step}"` : "";
      return `<label>${field.label}<input name="${field.name}" type="${field.type}" ${min} ${step} ${required}></label>`;
    }).join("");
  };

  const renderList = (state = "ready") => {
    if (state === "loading") {
      list.innerHTML = loadingMarkup;
      return;
    }
    if (state === "error") {
      list.innerHTML = '<div class="state-message state-error" role="alert">We could not load these records. Please try again.</div><button class="button-quiet" type="button" data-retry>Try again</button>';
      list.querySelector("[data-retry]").addEventListener("click", loadRecords);
      return;
    }
    if (!records.length) {
      list.innerHTML = `<p class="state-message">${resource.empty}</p>`;
      return;
    }
    const term = (search?.value || "").trim().toLowerCase();
    const shown = term ? records.filter((record) => Object.values(record).join(" ").toLowerCase().includes(term)) : records;
    if (!shown.length) {
      list.innerHTML = '<p class="state-message">No records match your search.</p>';
      return;
    }
    list.innerHTML = shown.map((record) => `<article class="record-card" data-id="${escapeHtml(record.id)}"><div><div class="record-main"><div><h3>${escapeHtml(resource.title(record))}</h3><p>${resource.subtitle}${record.testRecord ? ' <span class="tag">TEST RECORD</span>' : ""}</p></div></div><div class="record-values">${resource.values(record).map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("")}</div></div><div class="record-actions"><button class="button-quiet" type="button" data-edit="${escapeHtml(record.id)}">Edit</button><button class="button-danger" type="button" data-delete="${escapeHtml(record.id)}">Delete</button></div></article>`).join("");
    list.querySelectorAll("[data-edit]").forEach((button) => button.addEventListener("click", () => startEdit(button.dataset.edit)));
    list.querySelectorAll("[data-delete]").forEach((button) => button.addEventListener("click", () => removeRecord(button.dataset.delete)));
  };

  const resetForm = () => {
    form.reset();
    editingId = null;
    submitButton.textContent = `Add ${resource.noun ?? (resourceName === "debts" ? "debt" : resourceName === "incomes" ? "income source" : resourceName === "repayments" ? "payment" : "expense")}`;
    formHeading.textContent = `Add ${resource.nounA ?? (resourceName === "debts" ? "a debt" : resourceName === "incomes" ? "an income source" : resourceName === "repayments" ? "a payment" : "an expense")}`;
    cancelButton.hidden = true;
    formError.textContent = "";
  };

  const loadRecords = async () => {
    renderList("loading");
    try {
      records = await resource.get();
      renderList();
    } catch (error) {
      renderList("error");
    }
  };

  const startEdit = (id) => {
    const record = records.find((item) => item.id === id);
    if (!record) return;
    editingId = id;
    formHeading.textContent = "Edit record";
    resource.fields.forEach((field) => {
      if (field.type === "checkbox") form.elements[field.name].checked = record[field.name] === true;
      else form.elements[field.name].value = record[field.name] ?? "";
    });
    submitButton.textContent = "Save changes";
    cancelButton.hidden = false;
    formError.textContent = "";
    form.elements[resource.fields[0].name].focus();
  };

  const removeRecord = async (id) => {
    try {
      await resource.methods[2](id);
      records = records.filter((record) => record.id !== id);
      renderList();
    } catch (error) {
      renderList("error");
    }
  };

  await resource.prepare?.();
  renderFormFields();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.textContent = "";
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(resource.fields.map((field) => {
      if (field.type === "checkbox") return [field.name, form.elements[field.name].checked];
      const value = form.elements[field.name].value.trim();
      return [field.name, field.type === "number" ? Number(value) : value];
    }));
    if (resource.fields.some((field) => field.type === "number" && (!Number.isFinite(data[field.name]) || data[field.name] < 0))) {
      formError.textContent = "Enter valid non-negative amounts.";
      return;
    }
    try {
      const saved = editingId ? await resource.methods[1](editingId, data) : await resource.methods[0](data);
      if (editingId) records = records.map((record) => record.id === editingId ? saved : record);
      else records = [saved, ...records];
      resetForm();
      renderList();
    } catch (error) {
      formError.textContent = error.message || "We could not save this record. Please try again.";
    }
  });
  cancelButton.addEventListener("click", resetForm);
  search?.addEventListener("input", () => renderList());

  await loadRecords();
};
