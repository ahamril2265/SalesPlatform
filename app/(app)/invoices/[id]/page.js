import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { rm, fmtDate } from "@/lib/money";
import { Badge } from "@/components/ui";
import { PaymentForm, CancelInvoice, PrintButton } from "./tools";

export default async function InvoicePage({ params }) {
  await requireAdmin();
  const inv = await db.invoice.findUnique({
    where: { id: Number((await params).id) },
    include: { customer: true, lines: true, payments: { orderBy: { date: "asc" } }, order: { include: { salesperson: true } }, creditNote: true },
  });
  if (!inv) notFound();
  const company = {
    name: process.env.COMPANY_NAME || "Your Company Sdn Bhd",
    detail: process.env.COMPANY_DETAIL || "Address · Phone · Email",
    sst: process.env.COMPANY_SST || "",
  };
  const byRate = {};
  for (const l of inv.lines) byRate[l.taxRate] = (byRate[l.taxRate] || 0) + l.tax;

  return (
    <div className="space-y-4">
      <div className="no-print flex gap-2 items-center flex-wrap">
        <Badge s={inv.status} /><PrintButton />
        {inv.status === "ISSUED" && inv.paid === 0 && <CancelInvoice id={inv.id} />}
      </div>

      <div className="card print:border-0 print:p-0">
        <div className="flex justify-between flex-wrap gap-4 border-b pb-4 mb-4">
          <div>
            <div className="text-xl font-bold">{company.name}</div>
            <div className="text-sm text-slate-600">{company.detail}</div>
            {company.sst && <div className="text-sm text-slate-600">SST No: {company.sst}</div>}
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold">{inv.status === "CANCELLED" ? "INVOICE (CANCELLED)" : "TAX INVOICE"}</div>
            <div className="font-mono">{inv.number}</div>
            <div className="text-sm">Date: {fmtDate(inv.date)} · Due: {fmtDate(inv.dueDate)}</div>
            {inv.order && <div className="text-sm text-slate-500">Order {inv.order.number} · {inv.order.salesperson.name}</div>}
          </div>
        </div>
        <div className="text-sm mb-4">
          <div className="label">Bill to</div>
          <div className="font-medium">{inv.customer.name}</div>
          {inv.customer.address && <div>{inv.customer.address}</div>}
          {inv.customer.regNo && <div>Reg: {inv.customer.regNo}</div>}
          {inv.customer.sstNo && <div>SST: {inv.customer.sstNo}</div>}
        </div>
        <table className="tbl">
          <thead><tr><th>#</th><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Disc</th><th className="num">Amount</th><th className="num">SST</th></tr></thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={l.id}><td>{i + 1}</td><td>{l.description}</td><td className="num">{l.qty}</td><td className="num">{rm(l.price)}</td>
                <td className="num">{l.discount ? `${l.discount}%` : ""}</td><td className="num">{rm(l.amount)}</td><td className="num">{l.taxRate}% {rm(l.tax)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end mt-4">
          <table className="text-sm w-64">
            <tbody>
              <tr><td>Subtotal</td><td className="num">{rm(inv.subtotal)}</td></tr>
              {Object.entries(byRate).filter(([r]) => r !== "0").map(([r, v]) => <tr key={r}><td>SST {r}%</td><td className="num">{rm(v)}</td></tr>)}
              <tr className="font-semibold text-base border-t"><td>Total</td><td className="num">{rm(inv.total)}</td></tr>
              {inv.paid > 0 && <tr><td>Paid</td><td className="num">−{rm(inv.paid)}</td></tr>}
              {inv.status === "ISSUED" && <tr className="font-semibold"><td>Balance due</td><td className="num">{rm(inv.total - inv.paid)}</td></tr>}
            </tbody>
          </table>
        </div>
        {inv.creditNote && <div className="mt-4 text-sm text-red-700">Cancelled by credit note {inv.creditNote.number} on {fmtDate(inv.creditNote.createdAt)}: {inv.creditNote.reason}</div>}
      </div>

      <div className="no-print grid md:grid-cols-2 gap-4">
        <div className="card">
          <h2>Payments</h2>
          <table className="tbl"><tbody>
            {inv.payments.map((p) => <tr key={p.id}><td>{fmtDate(p.date)}</td><td>{p.method}</td><td>{p.reference}</td><td className="num">{rm(p.amount)}</td></tr>)}
            {!inv.payments.length && <tr><td className="text-slate-500">None yet.</td></tr>}
          </tbody></table>
        </div>
        {inv.status === "ISSUED" && <div className="card"><h2>Record payment</h2><PaymentForm id={inv.id} balance={inv.total - inv.paid} /></div>}
      </div>
    </div>
  );
}
