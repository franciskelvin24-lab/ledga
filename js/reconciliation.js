import { read, write, sessionEmail } from "./platform.js";
import { getWorkspace } from "./workspace.js";
import { recordLedgerEvent } from "./ledger.js";
import { moneyToMinor, minorToMoney } from "./financial.js";

export const statements = (kind) => read().statements?.filter((item) =>
  item.ownerEmail === sessionEmail() && item.workspaceId === getWorkspace() && (!kind || item.kind === kind)) || [];

export const addStatement = ({ kind, lender = "", fileName = "", transactionText = "", extracted = {}, status = "Awaiting Review", originalDocumentReference = "" }) => {
  const id = globalThis.crypto?.randomUUID?.() || `statement-${Date.now()}`;
  write((state) => {
    state.statements ??=[];
    state.statements.unshift({
      id, kind, ownerEmail: sessionEmail(), workspaceId: getWorkspace(), lender, fileName,
      transactionText, extracted, status, originalDocumentReference: originalDocumentReference || fileName,
      extractionStatus: extracted?.rows?.length ? "Extracted - Needs Review" : "No Extracted Rows",
      createdAt: new Date().toISOString(),
      audit: [{ at: new Date().toISOString(), action: "created", status: "Awaiting Review" }]
    });
  });
  return id;
};

export const updateStatementReview = (id, rows) => {
  const cleaned = rows.map((row, index) => ({
    rowId: row.rowId || `${id}-${index + 1}`,
    date: String(row.date || "").slice(0, 10),
    description: String(row.description || "").trim(),
    reference: String(row.reference || "").trim(),
    amount: Number(row.amount || 0),
    type: row.type === "Debit" ? "Debit" : "Credit",
    balance: row.balance == null || row.balance === "" ? null : Number(row.balance),
    excluded: row.excluded === true,
    reviewStatus: row.excluded ? "Excluded" : "Included"
  }));
  write((state) => {
    const statement = state.statements?.find((item) => item.id === id);
    if (!statement) return;
    statement.extracted ??= {};
    statement.extracted.rows = cleaned;
    statement.status = "Reviewed";
    statement.extractionStatus = "Reviewed - Not Posted";
    statement.audit ??=[];
    statement.audit.unshift({ at: new Date().toISOString(), action: "reviewed", status: "Reviewed" });
  });
  return cleaned;
};

export const approveStatementReview = (id) => {
  write((state) => {
    const statement = state.statements?.find((item) => item.id === id);
    if (!statement) return;
    statement.status = "Imported - Awaiting Reconciliation";
    statement.extractionStatus = "Approved for Reconciliation";
    statement.audit ??=[];
    statement.audit.unshift({ at: new Date().toISOString(), action: "approved_import", status: statement.status });
  });
};

export const compareStatementRows = (statementId) => {
  const state = read();
  const statement = state.statements?.find((item) => item.id === statementId);
  if (!statement) return { exact: [], likely: [], unmatchedStatement: [], unmatchedLedger: [] };
  const ledger = state.ledger?.filter((entry) =>
    entry.ownerEmail === sessionEmail() && entry.workspaceId === getWorkspace() &&
    entry.confirmationStatus !== "reversed") || [];
  const usedLedger = new Set();
  const exact = [], likely = [], unmatchedStatement = [];
  (statement.extracted?.rows || []).filter((row) => !row.excluded).forEach((row) => {
    const amount = Number(row.amount || 0);
    const exactMatch = ledger.find((entry, index) => !usedLedger.has(index) &&
      Math.abs(Number(entry.amount) - amount) < 0.005 &&
      String(entry.transactionDate).slice(0, 10) === String(row.date).slice(0, 10));
    if (exactMatch) {
      usedLedger.add(ledger.indexOf(exactMatch));
      exact.push({ statementRow: row, ledgerEntry: exactMatch });
      return;
    }
    const likelyMatch = ledger.find((entry, index) => !usedLedger.has(index) &&
      Math.abs(Number(entry.amount) - amount) < 0.005 &&
      Math.abs(Date.parse(entry.transactionDate) - Date.parse(row.date)) <= 3 * 864e5);
    if (likelyMatch) {
      usedLedger.add(ledger.indexOf(likelyMatch));
      likely.push({ statementRow: row, ledgerEntry: likelyMatch, reasons: ["Amount matches", "Date differs by no more than 3 days"] });
    } else unmatchedStatement.push(row);
  });
  const unmatchedLedger = ledger.filter((entry) => !usedLedger.has(ledger.indexOf(entry)));
  return { exact, likely, unmatchedStatement, unmatchedLedger };
};

export const reconcileStatement = (id, { confirmedBalance, existingBalance, approved }) => {
  const existingMinor = moneyToMinor(existingBalance || 0);
  const confirmedMinor = moneyToMinor(confirmedBalance || 0);
  const differenceMinor = confirmedMinor - existingMinor;
  const existing = minorToMoney(existingMinor);
  const confirmed = minorToMoney(confirmedMinor);
  const difference = Number(minorToMoney(differenceMinor));
  let status = "Matched";
  if (difference) status = "Difference Detected";
  if (approved) status = "Confirmed";
  if (approved === false) status = "Rejected";
  write((state) => {
    state.reconciliation ??=[];
    const statement = state.statements?.find((item) => item.id === id);
    if (statement) {
      statement.status = approved === false ? "Rejected" : approved ? "Confirmed" : status;
      statement.audit ??=[];
      statement.audit.unshift({ at: new Date().toISOString(), action: approved === false ? "rejected" : approved ? "approved" : "matched", status: statement.status });
    }
    state.reconciliation.unshift({
      id: globalThis.crypto?.randomUUID?.() || `recon-${Date.now()}`,
      statementId: id, ownerEmail: sessionEmail(), workspaceId: getWorkspace(),
      existingBalance: existing, confirmedBalance: confirmed, difference,
      status, createdAt: new Date().toISOString(),
      explanation: difference ? ["Interest", "Fees", "Late charges", "Missing payments", "Calculation method differences"] : []
    });
  });
  if (approved) recordLedgerEvent({
    description: "Balance reconciliation adjustment", category: "Adjustment",
    transactionType: "adjustment", amount: difference,
    sourceModule: "reconciliation", confirmationStatus: "confirmed",
    auditDetails: `Statement reconciled; approved difference ${difference}`,
    sourceKey: `reconciliation:${id}`
  });
  return { status, difference };
};
