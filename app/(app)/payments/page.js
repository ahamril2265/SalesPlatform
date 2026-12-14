import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { money, fmtDate, custId } from "@/lib/money";

export default async function Payments() {
  await requireAdmin();
  const now = new Date();
  const [open, payments] = await Promise.all([
    db.invoice.findMany({ where: { status: "ISSUED" }, include: { customer: true }, orderBy: { dueDate: "asc" } }),
    db.payment.findMany({ include: { invoice: { include: { customer: true } } }, orderBy: { date: "desc" }, take: 300 }),
  ]);

  // Pending payments grouped by customer.
  const groups = {};
  for (const i of open) {
    const g = (groups[i.customerId] ||= { id: i.customerId, name: i.customer.name, phone: i.customer.phone, invoices: [], due: 0, overdue: 0 });
    const bal = i.total - i.paid;
    g.invoices.push({ ...i, bal, late: i.dueDate < now });
    g.due += bal;
    if (i.dueDate < now) g.overdue += bal;
  }
  const pending = Object.values(groups).sort((a, b) => b.due - a.due);
  const totalDue = pending.reduce((a, g) => a + g.due, 0);

  return (
    <div className="space-y-6">
      <h1>Payments</h1>

      <div className="card overflow-x-auto">
        <div className="flex justify-between items-baseline"><h2>Pending payments by customer</h2><div className="text-sm">Total outstanding: <b>{money(totalDue)}</b></div></div>
        <table className="tbl">
          <thead><tr><th>Customer ID</th><th>Customer</th><th>Invoices</th><th className="num">Overdue</th><th className="num">Outstanding</th></tr></thead>
          <tbody>
            {pending.map((g) => (
              <tr key={g.id}>
                <td className="font-mono text-xs">{custId(g.id)}</td>
                <td>{g.name}{g.phone && <div className="text-xs text-slate-500">{g.phone}</div>}</td>
                <td>
                  {g.invoices.map((i) => (
                    <div key={i.id} className="text-xs">
                      <Link href={`/invoices/${i.id}`} className="text-blue-600 font-mono">{i.number}</Link>
                      <span className={i.late ? "text-red-600" : "text-slate-500"}> · due {fmtDate(i.dueDate)} · {money(i.bal)}{i.paid > 0 ? " (part paid)" : ""}</span>
                    </div>
                  ))}
                </td>
                <td className={`num ${g.overdue ? "text-red-600 font-medium" : ""}`}>{g.overdue ? money(g.overdue) : "—"}</td>
                <td className="num font-medium">{money(g.due)}</td>
              </tr>
            ))}
            {!pending.length && <tr><td colSpan={5} className="text-slate-500">Nothing outstanding.</td></tr>}
          </tbody>
        </table>
        <p className="text-xs text-slate-500 mt-2">To record a payment, click the invoice number.</p>
      </div>

      <div className="card overflow-x-auto">
        <h2>Payments received</h2>
        <table className="tbl">
          <thead><tr><th>Date</th><th>Invoice</th><th>Customer ID</th><th>Customer</th><th>Method</th><th>Received into</th><th>Reference</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}><td>{fmtDate(p.date)}</td><td><Link href={`/invoices/${p.invoiceId}`} className="text-blue-600 font-mono text-xs">{p.invoice.number}</Link></td>
                <td className="font-mono text-xs">{custId(p.invoice.customerId)}</td><td>{p.invoice.customer.name}</td><td>{p.method}</td>
                <td>{p.account || "—"}</td><td>{p.reference}</td><td className="num">{money(p.amount)}</td></tr>
            ))}
            {!payments.length && <tr><td colSpan={8} className="text-slate-500">No payments yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
