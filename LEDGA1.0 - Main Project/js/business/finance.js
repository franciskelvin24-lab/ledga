// Business finance calculations from recorded data only. Recorded cash movements are not audited accounts or accounting profit.
const ymOf = (d) => d.toISOString().slice(0, 7);
export const lastMonths = (n) => Array.from({ length: n }, (_, k) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1 - k)); return ymOf(d); });
const mDiff = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));
// Occurrences of a record in month ym. Undated records count in the current month only.
export const times = (r, m) => { const s = (r.date || "").slice(0, 7); if (!s) return m === ymOf(new Date()) ? 1 : 0; const n = mDiff(s, m); if (n < 0) return 0; const f = r.frequency; return f === "Monthly" ? 1 : f === "Weekly" ? 4 : f === "Biweekly" ? 2 : f === "Quarterly" ? (n % 3 ? 0 : 1) : f === "Annual" ? (n % 12 ? 0 : 1) : n ? 0 : 1; };
export const sum = (a, k) => a.reduce((t, x) => t + Number(x[k] || 0), 0);
// Identical entries (same kind, title, amount, date, owner) are counted once so duplicates cannot distort results.
export const dedupe = (raw) => {
  const out = {};
  for (const [k, list] of Object.entries(raw)) {
    const seen = new Set();
    out[k] = list.filter((r) => {
      const sig = JSON.stringify([r.lender || r.source || r.name || r.customer || r.supplier || r.debtName, r.amount ?? r.balance ?? r.target, r.date || r.dueDate || r.nextDate || r.deadline || "", r.frequency || "", r.ownerEmail]);
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }
  return out;
};
export const monthly = (raw, n = 6) => lastMonths(n).map((ym) => ({ ym, income: raw.incomes.reduce((t, x) => t + x.amount * times(x, ym), 0), exp: raw.expenses.reduce((t, x) => t + x.amount * times(x, ym), 0) }));
const today = () => new Date().toISOString().slice(0, 10);
export const open = (list) => list.map((x) => { const out = Math.max(0, Number(x.amount) - Number(x.paidAmount || 0)); return { ...x, out, overdue: out > 0 && x.dueDate < today() }; });
export const summary = (raw) => { const m = monthly(raw, 6), rec = open(raw.receivables), pay = open(raw.payables), inc = sum(m, "income"), exp = sum(m, "exp");
  return { months: m, income: inc, expenses: exp, net: inc - exp, receivablesOut: sum(rec, "out"), receivablesOverdue: sum(rec.filter((x) => x.overdue), "out"), payablesOut: sum(pay, "out"), payablesOverdue: sum(pay.filter((x) => x.overdue), "out"), debt: sum(raw.debts, "balance"), monthlyRepayments: sum(raw.debts, "monthlyPayment"), repaid: sum(raw.repayments, "amount"), upcoming: raw.debts.filter((d) => d.dueDate >= today()).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5) }; };
// Simple forecast: average monthly net of months that have data, projected forward. An estimate, not a prediction.
export const forecast = (raw, ahead = 3) => { const m = monthly(raw, 6).filter((x) => x.income || x.exp); if (m.length < 3) return null; const avg = m.reduce((t, x) => t + x.income - x.exp, 0) / m.length; return { basedOn: m.length, avgNet: avg, next: Array.from({ length: ahead }, (_, i) => avg * (i + 1)) }; };
export const toCsv = (rows) => rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
