import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { money, fmtDate, custId } from "@/lib/money";
import { getT } from "@/lib/i18n-server";
import { VerifyButtons } from "../invoices/[id]/tools";

export default async function Payments() {
  const [, t] = await Promise.all([requireAdmin(), getT()]);
  const now = new Date();
  const [toVerify, open, payments] = await Promise.all([
    db.payment.findMany({ where: { status: "PENDING" }, include: { invoice: { include: { customer: true } }, raisedBy: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    db.invoice.findMany({ where: { status: "ISSUED" }, include: { customer: true }, orderBy: { dueDate: "asc" } }),
    db.payment.findMany({ where: { status: "VERIFIED" }, include: { invoice: { include: { customer: true } }, accountRef: true }, orderBy: { date: "desc" }, take: 300 }),
  ]);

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
      <h1>{t("Payments")}</h1>

      <div className={`card overflow-x-auto ${toVerify.length ? "border-amber-300" : ""}`}>
        <h2>{t("Waiting for verification")} ({toVerify.length})</h2>
        <table className="tbl">
          <thead><tr><th>{t("Date")}</th><th>{t("Invoice")}</th><th>{t("Customer")}</th><th>{t("Raised by")}</th><th>{t("Method")}</th><th>{t("Received into")}</th><th>{t("Reference")}</th><th className="num">{t("Amount")}</th><th></th></tr></thead>
          <tbody>
            {toVerify.map((p) => (
              <tr key={p.id}>
                <td>{fmtDate(p.date)}</td>
                <td><Link href={`/invoices/${p.invoiceId}`} className="text-blue-600 font-mono text-xs">{p.invoice.number}</Link></td>
                <td>{p.invoice.customer.name} <span className="text-xs text-slate-400">{custId(p.invoice.customerId)}</span></td>
                <td>{p.raisedBy?.name}</td><td>{t(p.method)}</td><td>{p.account}</td><td>{p.reference}</td>
                <td className="num">{money(p.amount)}</td><td><VerifyButtons id={p.id} /></td>
              </tr>
            ))}
            {!toVerify.length && <tr><td colSpan={9} className="text-slate-500">{t("Nothing to verify.")}</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <div className="flex justify-between items-baseline"><h2>{t("Pending payments by customer")}</h2><div className="text-sm">{t("Total outstanding")}: <b>{money(totalDue)}</b></div></div>
        <table className="tbl">
          <thead><tr><th>{t("Customer ID")}</th><th>{t("Customer")}</th><th>{t("Invoices")}</th><th className="num">{t("Overdue")}</th><th className="num">{t("Outstanding")}</th></tr></thead>
          <tbody>
            {pending.map((g) => (
              <tr key={g.id}>
                <td className="font-mono text-xs">{custId(g.id)}</td>
                <td>{g.name}{g.phone && <div className="text-xs text-slate-500">{g.phone}</div>}</td>
                <td>
                  {g.invoices.map((i) => (
                    <div key={i.id} className="text-xs">
                      <Link href={`/invoices/${i.id}`} className="text-blue-600 font-mono">{i.number}</Link>
                      <span className={i.late ? "text-red-600" : "text-slate-500"}> · {t("due")} {fmtDate(i.dueDate)} · {money(i.bal)}{i.paid > 0 ? ` (${t("part paid")})` : ""}</span>
                    </div>
                  ))}
                </td>
                <td className={`num ${g.overdue ? "text-red-600 font-medium" : ""}`}>{g.overdue ? money(g.overdue) : "—"}</td>
                <td className="num font-medium">{money(g.due)}</td>
              </tr>
            ))}
            {!pending.length && <tr><td colSpan={5} className="text-slate-500">{t("Nothing outstanding.")}</td></tr>}
          </tbody>
        </table>
        <p className="text-xs text-slate-500 mt-2">{t("To record a payment, click the invoice number.")}</p>
      </div>

      <div className="card overflow-x-auto">
        <h2>{t("Payments received")}</h2>
        <table className="tbl">
          <thead><tr><th>{t("Date")}</th><th>{t("Invoice")}</th><th>{t("Customer ID")}</th><th>{t("Customer")}</th><th>{t("Method")}</th><th>{t("Received into")}</th><th>{t("Reference")}</th><th className="num">{t("Amount")}</th></tr></thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}><td>{fmtDate(p.date)}</td><td><Link href={`/invoices/${p.invoiceId}`} className="text-blue-600 font-mono text-xs">{p.invoice.number}</Link></td>
                <td className="font-mono text-xs">{custId(p.invoice.customerId)}</td><td>{p.invoice.customer.name}</td><td>{t(p.method)}</td>
                <td>{p.accountRef ? `${p.accountRef.code} · ${p.accountRef.name}` : p.account || "—"}</td><td>{p.reference}</td><td className="num">{money(p.amount)}</td></tr>
            ))}
            {!payments.length && <tr><td colSpan={8} className="text-slate-500">{t("No payments yet.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
