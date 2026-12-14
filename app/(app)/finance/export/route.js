import ExcelJS from "exceljs";
import { currentUser } from "@/lib/auth";
import { range } from "@/lib/reports";
import { buildFinance } from "@/lib/finance";
import { getSettings } from "@/lib/settings";
import { payStatus } from "@/lib/money";

const n = (c) => Math.round(c || 0) / 100;

export async function GET(req) {
  const user = await currentUser();
  if (user?.role !== "ADMIN") return new Response("Admins only", { status: 403 });
  const p = new URL(req.url).searchParams;
  const r = range(p.get("from"), p.get("to"));
  const [d, s] = await Promise.all([buildFinance(r), getSettings()]);

  const wb = new ExcelJS.Workbook();
  wb.creator = s.companyName;
  const fmt = `"${s.currencySymbol} "#,##0.00`;
  const sheet = (name, columns, rows) => {
    const ws = wb.addWorksheet(name);
    ws.columns = columns.map(([header, key, width = 16, money]) => ({ header, key, width, style: money ? { numFmt: fmt } : {} }));
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    rows.forEach((row) => ws.addRow(row));
    return ws;
  };

  const pl = sheet("Profit & Loss", [["Item", "item", 44], [`Amount (${s.currencyCode})`, "amount", 18, true]], [
    { item: `${s.companyName} — ${r.fromStr} to ${r.toStr}` },
    { item: "Sales", amount: n(d.pnl.revenue) },
    { item: "Cost of goods sold", amount: -n(d.pnl.cogs) },
    { item: "Gross profit", amount: n(d.pnl.gross) },
    ...Object.entries(d.pnl.byCategory).map(([c, v]) => ({ item: `Expense: ${c}`, amount: -n(v) })),
    { item: "Other income (adjustments)", amount: n(d.pnl.otherIncome) },
    { item: "Expense adjustments", amount: -n(d.pnl.adjExpense) },
    { item: "Net profit", amount: n(d.pnl.net) },
  ]);
  pl.getRow(pl.rowCount).font = { bold: true };

  sheet("Sales ledger", [["Invoice", "no"], ["Date", "date", 12], ["Customer", "cust", 30], ["Salesperson", "sp", 18], ["Status", "st", 18], ["Total", "total", 14, true], ["Paid", "paid", 14, true], ["Balance", "bal", 14, true]],
    d.invoices.map((i) => ({ no: i.number, date: i.date, cust: i.customer.name, sp: i.order?.salesperson.name, st: payStatus(i).label, total: n(i.total), paid: n(i.paid), bal: i.status === "ISSUED" ? n(i.total - i.paid) : 0 })));
  sheet("Payments", [["Date", "date", 12], ["Invoice", "inv"], ["Customer", "cust", 30], ["Method", "m"], ["Received into", "acc", 30], ["Reference", "ref"], ["Amount", "amt", 14, true]],
    d.payments.map((x) => ({ date: x.date, inv: x.invoice.number, cust: x.invoice.customer.name, m: x.method, acc: x.accountRef ? `${x.accountRef.code} ${x.accountRef.name}` : x.account, ref: x.reference, amt: n(x.amount) })));
  sheet("Expenses", [["Date", "date", 12], ["Supplier", "sup", 30], ["Category", "cat", 20], ["Reference", "ref"], ["Amount", "amt", 14, true], ["Notes", "notes", 30]],
    d.expenses.map((e) => ({ date: e.date, sup: e.supplier, cat: e.category, ref: e.reference, amt: n(e.amount), notes: e.notes })));
  sheet("Adjustments", [["Date", "date", 12], ["Account", "acc", 30], ["Type", "type", 12], ["Reason", "reason", 50], ["Amount", "amt", 14, true]],
    d.adjustments.map((a) => ({ date: a.date, acc: `${a.account.code} ${a.account.name}`, type: a.account.type, reason: a.reason, amt: n(a.amount) })));
  sheet("Stock valuation", [["Code", "code"], ["Product", "name", 34], ["Lot date", "date", 12], ["Qty left", "qty", 10], ["Unit", "unit", 12], ["Cost each", "cost", 14, true], ["Value", "value", 14, true]],
    d.inventory.flatMap((i) => i.lots.map((b) => ({ code: i.code, name: i.name, date: b.createdAt, qty: b.remaining, unit: i.unit, cost: n(b.unitCost), value: n(b.remaining * b.unitCost) }))));
  sheet("Debtor ageing", [["Customer", "name", 30], ["Not due", "current", 14, true], ["1-30", "d30", 14, true], ["31-60", "d60", 14, true], ["61-90", "d90", 14, true], ["90+", "d90p", 14, true], ["Total", "total", 14, true]],
    d.ageing.map((a) => ({ ...Object.fromEntries(["current", "d30", "d60", "d90", "d90p", "total"].map((k) => [k, n(a[k])])), name: a.name })));
  sheet("By product", [["Code", "code"], ["Product", "name", 34], ["Qty sold", "qty", 10], ["Sales", "rev", 14, true], ["Cost", "cost", 14, true], ["Margin", "m", 14, true]],
    d.byProduct.map((x) => ({ code: x.code, name: x.name, qty: x.qty, rev: n(x.revenue), cost: n(x.cost), m: n(x.revenue - x.cost) })));
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((c) => { if (c.value instanceof Date) c.numFmt = "dd/mm/yyyy"; })));

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="financial-audit_${r.fromStr}_${r.toStr}.xlsx"`,
    },
  });
}
