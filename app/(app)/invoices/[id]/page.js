import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, fmtDate, payStatus, custId } from "@/lib/money";
import { getSettings, getPaymentAccounts } from "@/lib/settings";
import { getT } from "@/lib/i18n-server";
import { Badge } from "@/components/ui";
import { PaymentForm, CancelInvoice, PrintButton, VerifyButtons } from "./tools";

export default async function InvoicePage({ params }) {
  const [user, t, s] = await Promise.all([requireUser(), getT(), getSettings()]);
  const admin = isAdmin(user);
  const inv = await db.invoice.findUnique({
    where: { id: Number((await params).id) },
    include: {
      customer: true, lines: true, creditNote: true, order: { include: { salesperson: true } },
      payments: { orderBy: { date: "asc" }, include: { raisedBy: { select: { name: true } } } },
    },
  });
  // Salespeople may only see invoices for their own orders.
  if (!inv || (!admin && inv.order?.salespersonId !== user.id)) notFound();
  const ps = payStatus(inv);
  const accounts = inv.status === "ISSUED" ? await getPaymentAccounts() : [];
  const pendingSum = inv.payments.filter((p) => p.status === "PENDING").reduce((a, p) => a + p.amount, 0);
  const open = inv.total - inv.paid - pendingSum;

  return (
    <div className="space-y-4">
      <div className="no-print flex gap-2 items-center flex-wrap">
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ps.cls}`}>{t(ps.label)}</span>
        <PrintButton />
        {admin && inv.status === "ISSUED" && inv.paid === 0 && !pendingSum && <CancelInvoice id={inv.id} />}
      </div>

      <div className="card print:border-0 print:p-0">
        <div className="flex justify-between flex-wrap gap-4 border-b pb-4 mb-4">
          <div>
            <div className="text-xl font-bold">{s.companyName}</div>
            {s.companyRegNo && <div className="text-xs text-slate-500">{s.companyRegNo}</div>}
            <div className="text-sm text-slate-600 max-w-md">{s.companyDetail}</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold">{inv.status === "CANCELLED" ? t("INVOICE (CANCELLED)") : t("INVOICE")}</div>
            <div className="font-mono">{inv.number}</div>
            <div className="text-sm">{t("Date")}: {fmtDate(inv.date)} · {t("Due")}: {fmtDate(inv.dueDate)}</div>
            {inv.order && <div className="text-sm text-slate-500">{t("Order")} {inv.order.number} · {inv.order.salesperson.name}</div>}
          </div>
        </div>
        <div className="text-sm mb-4">
          <div className="label">{t("Bill to")}</div>
          <div className="font-medium">{inv.customer.name} <span className="text-slate-500 font-normal">({custId(inv.customerId)})</span></div>
          {inv.customer.address && <div>{inv.customer.address}</div>}
          {inv.customer.regNo && <div>{t("Reg")}: {inv.customer.regNo}</div>}
          {inv.customer.phone && <div>{t("Tel")}: {inv.customer.phone}</div>}
        </div>
        <table className="tbl">
          <thead><tr><th>#</th><th>{t("Description")}</th><th className="num">{t("Qty")}</th><th>{t("Unit")}</th><th className="num">{t("Unit price")}</th><th className="num">{t("Disc")}</th><th className="num">{t("Amount")}</th></tr></thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={l.id}><td>{i + 1}</td><td>{l.description}</td><td className="num">{l.qty}</td><td>{l.uom}{l.factor > 1 ? ` (${l.factor})` : ""}</td>
                <td className="num">{money(l.price)}</td><td className="num">{l.discount ? `${l.discount}%` : ""}</td><td className="num">{money(l.amount)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end mt-4">
          <table className="text-sm w-72">
            <tbody>
              <tr className="font-semibold text-base"><td>{t("Total")} ({s.currencyCode})</td><td className="num">{money(inv.total)}</td></tr>
              {inv.paid > 0 && <tr><td>{t("Paid")}</td><td className="num">−{money(inv.paid)}</td></tr>}
              {inv.status === "ISSUED" && <tr className="font-semibold"><td>{t("Balance due")}</td><td className="num">{money(inv.total - inv.paid)}</td></tr>}
            </tbody>
          </table>
        </div>
        {s.invoiceFooter && <div className="mt-6 text-sm text-slate-600 whitespace-pre-line">{s.invoiceFooter}</div>}
        {inv.creditNote && <div className="mt-4 text-sm text-red-700">{t("Cancelled by credit note")} {inv.creditNote.number} · {fmtDate(inv.creditNote.createdAt)}: {inv.creditNote.reason}</div>}
      </div>

      <div className="no-print grid md:grid-cols-2 gap-4">
        <div className="card overflow-x-auto">
          <h2>{t("Payments")}</h2>
          <table className="tbl text-sm"><tbody>
            {inv.payments.map((p) => (
              <tr key={p.id} className={p.status === "REJECTED" ? "text-slate-400 line-through" : ""}>
                <td>{fmtDate(p.date)}</td><td>{t(p.method)}<div className="text-xs text-slate-500">{p.account}{p.reference && ` · ${p.reference}`}</div></td>
                <td className="num">{money(p.amount)}</td>
                <td>
                  {p.status === "PENDING" ? (admin ? <VerifyButtons id={p.id} /> : <Badge s="PENDING" t={t} />) : <Badge s={p.status} t={t} />}
                  {p.raisedBy && <div className="text-xs text-slate-500">{t("by")} {p.raisedBy.name}</div>}
                  {p.rejectReason && <div className="text-xs text-red-600 no-underline">{p.rejectReason}</div>}
                </td>
              </tr>
            ))}
            {!inv.payments.length && <tr><td className="text-slate-500">{t("None yet.")}</td></tr>}
          </tbody></table>
        </div>
        {inv.status === "ISSUED" && open > 0 && (
          <div className="card"><h2>{admin ? t("Record payment") : t("Record a payment received")}</h2>
            <PaymentForm id={inv.id} balance={open} accounts={accounts} admin={admin} /></div>
        )}
      </div>
    </div>
  );
}
