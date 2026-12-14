import "server-only";
import { db } from "./db";

export function range(from, to) {
  const now = new Date();
  const f = from ? new Date(from) : new Date(now.getFullYear(), now.getMonth(), 1);
  const t = to ? new Date(to) : now;
  const end = new Date(t); end.setHours(23, 59, 59, 999);
  return { from: f, to: end, fromStr: f.toLocaleDateString("en-CA"), toStr: t.toLocaleDateString("en-CA") };
}

export async function buildReports({ from, to }) {
  const inRange = { date: { gte: from, lte: to } };
  const lines = await db.invoiceLine.findMany({
    where: { invoice: { ...inRange, status: { not: "CANCELLED" } } },
    include: { product: true, invoice: { include: { order: { include: { salesperson: true } } } } },
  });
  const expenses = await db.expense.findMany({ where: inRange, orderBy: { date: "asc" } });
  const open = await db.invoice.findMany({ where: { status: "ISSUED" }, include: { customer: true } });

  const sales = { subtotal: 0, tax: 0, cost: 0 };
  const byProduct = {}, bySales = {}, sst = {};
  for (const l of lines) {
    sales.subtotal += l.amount; sales.tax += l.tax; sales.cost += l.cost * l.qty;
    const p = (byProduct[l.productId] ||= { code: l.product.code, name: l.product.name, qty: 0, revenue: 0, cost: 0 });
    p.qty += l.qty; p.revenue += l.amount; p.cost += l.cost * l.qty;
    const sp = l.invoice.order?.salesperson?.name || "Direct";
    const s = (bySales[sp] ||= { name: sp, revenue: 0, invoices: new Set() });
    s.revenue += l.amount; s.invoices.add(l.invoiceId);
    const r = (sst[l.taxRate] ||= { rate: l.taxRate, taxable: 0, tax: 0 });
    r.taxable += l.amount; r.tax += l.tax;
  }
  const expTotal = expenses.reduce((a, e) => a + e.amount, 0);
  const byCategory = {};
  for (const e of expenses) byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;

  const now = Date.now();
  const ageing = {};
  for (const i of open) {
    const days = Math.floor((now - i.dueDate.getTime()) / 86400000);
    const bucket = days <= 0 ? "current" : days <= 30 ? "d30" : days <= 60 ? "d60" : days <= 90 ? "d90" : "d90p";
    const a = (ageing[i.customerId] ||= { name: i.customer.name, current: 0, d30: 0, d60: 0, d90: 0, d90p: 0, total: 0 });
    const bal = i.total - i.paid;
    a[bucket] += bal; a.total += bal;
  }

  return {
    sales,
    pnl: { revenue: sales.subtotal, cogs: sales.cost, gross: sales.subtotal - sales.cost, expenses: expTotal, byCategory, net: sales.subtotal - sales.cost - expTotal },
    byProduct: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue),
    bySales: Object.values(bySales).map((s) => ({ ...s, invoices: s.invoices.size })).sort((a, b) => b.revenue - a.revenue),
    sst: Object.values(sst).sort((a, b) => a.rate - b.rate),
    ageing: Object.values(ageing).sort((a, b) => b.total - a.total),
    expenses,
  };
}
