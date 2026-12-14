import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, fmtDate, payStatus, custId, COMPANY } from "@/lib/money";
import { PaymentForm, CancelInvoice, PrintButton } from "./tools";

export default async function InvoicePage({ params }) {
  const user = await requireUser();
  const admin = isAdmin(user);
  const inv = await db.invoice.findUnique({
    where: { id: Number((await params).id) },
    include: { customer: true, lines: true, payments: { orderBy: { date: "asc" } }, order: { include: { salesperson: true } }, creditNote: true },
  });
  // Salespeople may only see invoices for their own orders.
  if (!inv || (!admin && inv.order?.salespersonId !== user.id)) notFound();
  const ps = payStatus(inv);
  const accounts = admin
    ? (await db.payment.findMany({ where: { account: { not: null } }, distinct: ["account"], select: { account: true } })).map((a) => a.account)
    : [];

  return (
    <div className="space-y-4">
      <div className="no-print flex gap-2 items-center flex-wrap">
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ps.cls}`}>{ps.label}</span>
        <PrintButton />
        {admin && inv.status === "ISSUED" && inv.paid === 0 && <CancelInvoice id={inv.id} />}
      </div>

      <div className="card print:border-0 print:p-0">
        <div className="flex justify-between flex-wrap gap-4 border-b pb-4 mb-4">
          <div>
            <div className="text-xl font-bold">{COMPANY.name}</div>
            <div className="text-sm text-slate-600 max-w-md">{COMPANY.detail}</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold">{inv.status === "CANCELLED" ? "INVOICE (CANCELLED)" : "INVOICE"}</div>
            <div className="font-mono">{inv.number}</div>
            <div className="text-sm">Date: {fmtDate(inv.date)} · Due: {fmtDate(inv.dueDate)}</div>
            {inv.order && <div className="text-sm text-slate-500">Order {inv.order.number} · {inv.order.salesperson.name}</div>}
          </div>
        </div>
        <div className="text-sm mb-4">
          <div className="label">Bill to</div>
          <div className="font-medium">{inv.customer.name} <span className="text-slate-500 font-normal">({custId(inv.customerId)})</span></div>
          {inv.customer.address && <div>{inv.customer.address}</div>}
          {inv.customer.regNo && <div>Reg: {inv.customer.regNo}</div>}
          {inv.customer.phone && <div>Tel: {inv.customer.phone}</div>}
        </div>
        <table className="tbl">
          <thead><tr><th>#</th><th>Description</th><th className="num">Qty</th><th>UOM</th><th className="num">Unit price</th><th className="num">Disc</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={l.id}><td>{i + 1}</td><td>{l.description}</td><td className="num">{l.qty}</td><td>{l.uom}{l.factor > 1 ? ` (${l.factor})` : ""}</td>
                <td className="num">{money(l.price)}</td><td className="num">{l.discount ? `${l.discount}%` : ""}</td><td className="num">{money(l.amount)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end mt-4">
          <table className="text-sm w-64">
            <tbody>
              <tr className="font-semibold text-base"><td>Total (BND)</td><td className="num">{money(inv.total)}</td></tr>
              {inv.paid > 0 && <tr><td>Paid</td><td className="num">−{money(inv.paid)}</td></tr>}
              {inv.status === "ISSUED" && <tr className="font-semibold"><td>Balance due</td><td className="num">{money(inv.total - inv.paid)}</td></tr>}
            </tbody>
          </table>
        </div>
        {inv.creditNote && <div className="mt-4 text-sm text-red-700">Cancelled by credit note {inv.creditNote.number} on {fmtDate(inv.creditNote.createdAt)}: {inv.creditNote.reason}</div>}
      </div>

      <div className="no-print grid md:grid-cols-2 gap-4">
        <div className="card">
          <h2>Payments</h2>
          <table className="tbl"><tbody>
            {inv.payments.map((p) => <tr key={p.id}><td>{fmtDate(p.date)}</td><td>{p.method}</td><td>{p.account}</td><td>{p.reference}</td><td className="num">{money(p.amount)}</td></tr>)}
            {!inv.payments.length && <tr><td className="text-slate-500">None yet.</td></tr>}
          </tbody></table>
        </div>
        {admin && inv.status === "ISSUED" && <div className="card"><h2>Record payment</h2><PaymentForm id={inv.id} balance={inv.total - inv.paid} accounts={accounts} /></div>}
      </div>
    </div>
  );
}
