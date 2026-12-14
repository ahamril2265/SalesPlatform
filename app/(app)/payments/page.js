import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { rm, fmtDate } from "@/lib/money";

export default async function Payments() {
  await requireAdmin();
  const payments = await db.payment.findMany({ include: { invoice: { include: { customer: true } } }, orderBy: { date: "desc" }, take: 300 });
  return (
    <div className="space-y-4">
      <h1>Payments received</h1>
      <p className="text-sm text-slate-500">To record a payment, open the invoice from <Link href="/invoices?status=ISSUED" className="text-blue-600">Unpaid invoices</Link>.</p>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Method</th><th>Reference</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}><td>{fmtDate(p.date)}</td><td><Link href={`/invoices/${p.invoiceId}`} className="text-blue-600 font-mono text-xs">{p.invoice.number}</Link></td>
                <td>{p.invoice.customer.name}</td><td>{p.method}</td><td>{p.reference}</td><td className="num">{rm(p.amount)}</td></tr>
            ))}
            {!payments.length && <tr><td colSpan={6} className="text-slate-500">No payments yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
