import { API_BASE_URL, DATA_MODE } from "./config.js";
import { getWorkspace } from "./workspace.js";
import { check, ensureStarter, categoryOf } from "./subscription/engine.js";
import { logEvent, registerUser, isSuspended, sessionEmail } from "./platform.js";
import { recordLedgerEvent } from "./ledger.js";
import { moneyToMinor, minorToMoney } from "./financial.js";

export { API_BASE_URL };

const createId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Mock state is intentionally in memory only; replace these methods with fetch calls when the API exists.
// Mock records are separated per workspace (personal/business) and persisted in localStorage for the demo.
const KEY = "solva.mock.v1";
let db = {};
try { db = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { db = {}; }
const bucket = () => {
  if (DATA_MODE !== "mock") throw new Error("API mode is not connected yet. No mock data is substituted.");
  const b = (db[getWorkspace()] ??= {});
  ["debts", "incomes", "expenses", "repayments", "receivables", "payables", "budgets", "goals"].forEach((k) => { b[k] ??= []; });
  return b;
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage unavailable */ } };
const store = { get debts() { return bucket().debts; }, get incomes() { return bucket().incomes; }, get expenses() { return bucket().expenses; }, get repayments() { return bucket().repayments; }, get receivables() { return bucket().receivables; }, get payables() { return bucket().payables; }, get budgets() { return bucket().budgets; }, get goals() { return bucket().goals; } };
export const resetMockData = () => { db = {}; save(); };

const clone = (value) => structuredClone(value);
// Feature required to write each collection, per account type. Individual accounts never receive business features.
const GATE_IND = { debts: "debt_tracking", repayments: "debt_tracking", receivables: "business_receivables", payables: "business_payables", budgets: "business_budgets", goals: "business_financial_goals" };
const GATE_BIZ = { debts: "business_repayment_planner", repayments: "business_repayment_planner", incomes: "business_income_expense", expenses: "business_income_expense", receivables: "business_receivables", payables: "business_payables", budgets: "business_budgets", goals: "business_financial_goals" };
const gate = (collection) => { const f = (categoryOf(sessionEmail()) === "business" ? GATE_BIZ : GATE_IND)[collection], c = f && check(f); if (c && !c.allowed) throw new Error(c.message);
  if ((collection === "budgets" || collection === "goals") && store[collection].length >= 1 && !check("business_multiple_budgets_goals").allowed) throw new Error("Your plan allows one budget and one goal. Multiple budgets and goals are available on Business Pro."); };
const respond = (value) => { save(); return Promise.resolve().then(() => clone(value)); };
const getCollection = (collection) => respond(store[collection]);
const addRecord = (collection, data) => {
  gate(collection);
  const now = new Date().toISOString();
  const record = {
    ...data,
    id: createId(),
    ownerId: sessionEmail(),
    ownerEmail: sessionEmail(),
    workspaceId: getWorkspace(),
    recordType: collection,
    amount: data.amount ?? data.balance ?? data.target ?? 0,
    currency: data.currency || "NGN",
    transactionDate: data.transactionDate || data.date || data.dueDate || data.nextDate || data.deadline || now.slice(0, 10),
    createdAt: data.createdAt || now,
    sourceModule: data.sourceModule || collection,
    status: data.status || "confirmed",
    supportingEvidenceReference: data.supportingEvidenceReference || null,
    auditMetadata: data.auditMetadata || [{ at: now, action: "created", actor: sessionEmail() }],
    isTestData: data.testRecord === true,
    testRecord: data.testRecord === true,
    migrationStatus: data.migrationStatus || "user_created",
    migrationSource: data.migrationSource || "user"
  };
  if ((collection === "receivables" || collection === "payables") && moneyToMinor(record.paidAmount || 0) > 0n) {
    record.paymentHistory = [{ at: new Date().toISOString().slice(0, 10), amount: minorToMoney(moneyToMinor(record.paidAmount)) }];
  }
  store[collection].unshift(record);
  logEvent(`${collection}_created`, `${collection.slice(0, -1)} record created (${getWorkspace()})`, { notify: true, category: "records", meta: { collection, workspace: getWorkspace(), recordId: record.id } });
  if (!record.testRecord) {
    let transactionType = collection === "incomes" ? "income" : collection === "expenses" ? "expense" : collection;
    let category = record.category || collection;
    let amount = Number(record.amount ?? record.balance ?? record.target ?? 0);
    if (collection === "debts") {
      transactionType = record.direction === "Owed to me" ? "receivable" : "liability";
      category = record.direction === "Owed to me" ? "Money owed to business" : "Loan proceeds";
      amount = Number(record.originalAmount || record.amount || record.balance || 0);
    } else if (collection === "repayments") {
      transactionType = "principal_repayment";
      category = "Debt repayment";
    } else if (collection === "receivables") {
      transactionType = "receivable";
      category = "Money owed to business";
    } else if (collection === "payables") {
      transactionType = "payable";
      category = "Money owed";
    }
    recordLedgerEvent({
      description: record.name || record.source || record.lender || record.customer || record.supplier || record.debtName || `${collection} record`,
      category,
      transactionType,
      amount,
      sourceModule: collection,
      relatedAccountId: record.id,
      relatedLoanOrDebtId: collection === "debts" ? record.id : null,
      confirmationStatus: "confirmed",
      sourceKey: `${collection}:${record.id}`,
      auditDetails: `${collection} record created`
    });
  }
  return respond(record);
};
const updateRecord = (collection, id, data) => {
  const index = store[collection].findIndex((record) => record.id === id);
  if (index < 0) return Promise.reject(new Error("Record not found."));
  gate(collection);
  const old = store[collection][index], rec = { ...old, ...data, id };
  rec.ownerId = rec.ownerId || sessionEmail();
  rec.ownerEmail = rec.ownerEmail || sessionEmail();
  rec.workspaceId = rec.workspaceId || getWorkspace();
  rec.recordType = rec.recordType || collection;
  rec.currency = rec.currency || "NGN";
  rec.transactionDate = rec.transactionDate || rec.date || rec.dueDate || rec.nextDate || rec.deadline || new Date().toISOString().slice(0, 10);
  rec.createdAt = rec.createdAt || new Date().toISOString();
  rec.sourceModule = rec.sourceModule || collection;
  rec.status = rec.status || "confirmed";
  rec.supportingEvidenceReference = rec.supportingEvidenceReference || null;
  rec.auditMetadata = [...(rec.auditMetadata || []), { at: new Date().toISOString(), action: "updated", actor: sessionEmail() }];
  if (collection === "receivables" || collection === "payables") {
    const d = moneyToMinor(rec.paidAmount || 0) - moneyToMinor(old.paidAmount || 0);
    if (d !== 0n) rec.paymentHistory = [...(old.paymentHistory || []), { at: new Date().toISOString().slice(0, 10), amount: minorToMoney(d) }];
  }
  store[collection][index] = rec;
  logEvent(`${collection}_updated`, `${collection.slice(0, -1)} record updated (${getWorkspace()})`, { meta: { collection, recordId: id } });
  return respond(store[collection][index]);
};
const deleteRecord = (collection, id) => {
  const index = store[collection].findIndex((record) => record.id === id);
  if (index < 0) return Promise.reject(new Error("Record not found."));
  gate(collection);
  store[collection].splice(index, 1);
  logEvent(`${collection}_deleted`, `${collection.slice(0, -1)} record deleted (${getWorkspace()})`, { meta: { collection, recordId: id } });
  return respond({ id });
};

export const getDebts = () => getCollection("debts");
export const addDebt = (data) => addRecord("debts", data);
export const updateDebt = (id, data) => updateRecord("debts", id, data);
export const deleteDebt = (id) => deleteRecord("debts", id);

export const getIncomes = () => getCollection("incomes");
export const addIncome = (data) => addRecord("incomes", data);
export const updateIncome = (id, data) => updateRecord("incomes", id, data);
export const deleteIncome = (id) => deleteRecord("incomes", id);

export const getExpenses = () => getCollection("expenses");
export const addExpense = (data) => addRecord("expenses", data);
export const updateExpense = (id, data) => updateRecord("expenses", id, data);
export const deleteExpense = (id) => deleteRecord("expenses", id);

export const getPayments = async () => {
  const [debts, expenses] = await Promise.all([getDebts(), getExpenses()]);
  return [
    ...debts.map((debt) => ({ id: debt.id, title: debt.lender, amount: debt.monthlyPayment, date: debt.dueDate, type: "Debt payment", testRecord: debt.testRecord === true })),
    ...expenses.map((expense) => ({ id: expense.id, title: expense.name, amount: expense.amount, date: expense.dueDate, type: "Expense", testRecord: expense.testRecord === true }))
  ].sort((left, right) => left.date.localeCompare(right.date));
};

export const getCalendarEntries = () => getPayments();

export const login = async ({ email, password }) => {
  if (!email || !password) throw new Error("Enter your email and password.");
  if (isSuspended(email)) throw new Error("This account is suspended. Please contact support.");
  registerUser({ email }, "login");
  ensureStarter(email);
  return { token: `mock-${createId()}`, user: { email } };
};

export const signup = async ({ name, email, password, accountType, businessName, phone, industry }) => {
  if (!name || !email || !password) throw new Error("Complete all required fields.");
  if (isSuspended(email)) throw new Error("This account is suspended. Please contact support.");
  registerUser({ name, email, accountType: accountType === "business" ? "business" : "individual", businessName, phone, industry }, "signup");
  ensureStarter(email);
  return { token: `mock-${createId()}`, user: { name, email } };
};

// Repayments: the mock "server" also adjusts the debt balance, as a real backend would.
const debtOf = (id) => store.debts.find((debt) => debt.id === id);
export const getRepayments = () => getCollection("repayments");
export const addRepayment = (data) => {
  const debt = debtOf(data.debtId);
  if (!debt) return Promise.reject(new Error("Choose a debt."));
  const remaining = subtractMoney(debt.balance, data.amount);
  debt.balance = Math.max(0, Number(remaining)).toFixed(2);
  return addRecord("repayments", { ...data, debtName: debt.lender });
};
export const deleteRepayment = (id) => {
  const record = store.repayments.find((item) => item.id === id);
  const debt = record && debtOf(record.debtId);
  if (debt) debt.balance = addMoney(debt.balance, record.amount);
  return deleteRecord("repayments", id);
};
export const updateRepayment = async (id, data) => { await deleteRepayment(id); return addRepayment(data); };

export const getReceivables = () => getCollection("receivables");
export const addReceivable = (data) => addRecord("receivables", data);
export const updateReceivable = (id, data) => updateRecord("receivables", id, data);
export const deleteReceivable = (id) => deleteRecord("receivables", id);

export const getPayables = () => getCollection("payables");
export const addPayable = (data) => addRecord("payables", data);
export const updatePayable = (id, data) => updateRecord("payables", id, data);
export const deletePayable = (id) => deleteRecord("payables", id);

export const getBudgets = () => getCollection("budgets");
export const addBudget = (data) => addRecord("budgets", data);
export const updateBudget = (id, data) => updateRecord("budgets", id, data);
export const deleteBudget = (id) => deleteRecord("budgets", id);

export const getGoals = () => getCollection("goals");
export const addGoal = (data) => addRecord("goals", data);
export const updateGoal = (id, data) => updateRecord("goals", id, data);
export const deleteGoal = (id) => deleteRecord("goals", id);
