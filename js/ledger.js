import { read, write, sessionEmail } from "./platform.js";
import { getWorkspace } from "./workspace.js";

const DAY = () => new Date().toISOString();
const uid = () => globalThis.crypto?.randomUUID?.() || `ledger-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const ledgerEntries = (workspaceId = getWorkspace()) => read().ledger?.filter((entry) =>
  entry.workspaceId === workspaceId && entry.ownerEmail === sessionEmail()) || [];

export const recordLedgerEvent = (event) => {
  const ownerEmail = (event.ownerEmail || sessionEmail()).toLowerCase();
  const workspaceId = event.workspaceId || getWorkspace();
  const transactionId = event.transactionId || uid();
  const date = event.transactionDate || DAY();
  write((state) => {
    state.ledger ??= [];
    if (state.ledger.some((entry) => entry.sourceKey === event.sourceKey && event.sourceKey)) return;
    state.ledger.push({
      transactionId,
      ownerEmail,
      workspaceType: workspaceId === "business" ? "business" : "personal",
      workspaceId,
      transactionDate: date,
      createdAt: DAY(),
      description: event.description || "",
      category: event.category || "Uncategorised",
      transactionType: event.transactionType || "adjustment",
      amount: Number(event.amount || 0),
      currency: "NGN",
      paymentMethod: event.paymentMethod || "Not recorded",
      sourceModule: event.sourceModule || "unknown",
      relatedAccountId: event.relatedAccountId || null,
      relatedLoanOrDebtId: event.relatedLoanOrDebtId || null,
      relatedRepaymentId: event.relatedRepaymentId || null,
      attachmentReference: event.attachmentReference || null,
      confirmationStatus: event.confirmationStatus || "confirmed",
      testRecord: event.testRecord === true,
      sourceKey: event.sourceKey || null,
      audit: [{ at: DAY(), action: "created", actor: ownerEmail, details: event.auditDetails || "Ledger event created" }]
    });
  });
  return transactionId;
};

export const genuineLedgerEntries = (workspaceId = getWorkspace()) =>
  ledgerEntries(workspaceId).filter((entry) => !entry.testRecord);
