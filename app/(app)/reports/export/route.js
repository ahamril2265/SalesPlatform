import { currentUser } from "@/lib/auth";
import { range, buildReports } from "@/lib/reports";

const amt = (s) => ((s || 0) / 100).toFixed(2);
const csv = (rows) => "﻿" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");

export async function GET(req) {
  const user = await currentUser();
  if (user?.role !== "ADMIN") return new Response("Admins only", { status: 403 });
  const p = new URL(req.url).searchParams;
  const r = range(p.get("from"), p.get("to"));
  const d = await buildReports(r);
  const type = p.get("type");
  let rows;
  if (type === "pnl") rows = [["Item", "RM"], ["Sales", amt(d.pnl.revenue)], ["Cost of goods sold", amt(d.pnl.cogs)], ["Gross profit", amt(d.pnl.gross)],
    ...Object.entries(d.pnl.byCategory).map(([c, v]) => [`Expense: ${c}`, amt(v)]), ["Net profit", amt(d.pnl.net)]];
  else if (type === "sst") rows = [["Rate %", "Taxable value", "SST"], ...d.sst.map((s) => [s.rate, amt(s.taxable), amt(s.tax)])];
  else if (type === "salesperson") rows = [["Salesperson", "Invoices", "Sales"], ...d.bySales.map((s) => [s.name, s.invoices, amt(s.revenue)])];
  else if (type === "product") rows = [["Code", "Product", "Qty", "Sales", "Cost", "Margin"], ...d.byProduct.map((x) => [x.code, x.name, x.qty, amt(x.revenue), amt(x.cost), amt(x.revenue - x.cost)])];
  else if (type === "ageing") rows = [["Customer", "Not due", "1-30", "31-60", "61-90", "90+", "Total"], ...d.ageing.map((a) => [a.name, amt(a.current), amt(a.d30), amt(a.d60), amt(a.d90), amt(a.d90p), amt(a.total)])];
  else return new Response("Unknown report", { status: 400 });
  return new Response(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${type}_${r.fromStr}_${r.toStr}.csv"` },
  });
}
