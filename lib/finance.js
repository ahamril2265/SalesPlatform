import "server-only";
import { db } from "./db";
import { buildReports } from "./reports";

// Everything the Financial Audit tab and its exports show for one period.
export async function buildFinance({ from, to }) {
  const inRange = { date: { gte: from, lte: to } };
  const [base, invoices, payments, adjustments, lots, products] = await Promise.all([
    buildReports({ from, to }),
    db.invoice.findMany({ where: inRange, include: { customer: true, order: { include: { salesperson: true } } }, orderBy: { date: "asc" } }),
    db.payment.findMany({ where: { ...inRange, status: "VERIFIED" }, include: { accountRef: true, invoice: { include: { customer: true } } }, orderBy: { date: "asc" } }),
    db.adjustment.findMany({ where: inRange, include: { account: true }, orderBy: { date: "asc" } }),
    db.stockBatch.findMany({ where: { remaining: { gt: 0 } }, include: { product: true }, orderBy: [{ productId: "asc" }, { createdAt: "asc" }] }),
    db.product.count(),
  ]);

  const adjIncome = adjustments.filter((a) => a.account.type === "INCOME").reduce((s, a) => s + a.amount, 0);
  const adjExpense = adjustments.filter((a) => a.account.type === "EXPENSE").reduce((s, a) => s + a.amount, 0);
  const pnl = {
    ...base.pnl,
    otherIncome: adjIncome,
    adjExpense,
    net: base.pnl.gross - base.pnl.expenses + adjIncome - adjExpense,
  };

  const byAccount = {};
  for (const p of payments) {
    const key = p.accountRef ? `${p.accountRef.code} · ${p.accountRef.name}` : p.account || "—";
    byAccount[key] = (byAccount[key] || 0) + p.amount;
  }

  const inventory = {};
  for (const b of lots) {
    const i = (inventory[b.productId] ||= { code: b.product.code, name: b.product.name, unit: b.product.unit, qty: 0, value: 0, lots: [] });
    i.qty += b.remaining; i.value += b.remaining * b.unitCost; i.lots.push(b);
  }
  const inv = Object.values(inventory).sort((a, b) => b.value - a.value);

  return {
    ...base, pnl, invoices, payments, adjustments,
    receivedByAccount: Object.entries(byAccount).map(([account, amount]) => ({ account, amount })).sort((a, b) => b.amount - a.amount),
    inventory: inv, inventoryValue: inv.reduce((s, i) => s + i.value, 0), productCount: products,
  };
}
