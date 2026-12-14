import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, fmtDate, payStatus, custId } from "@/lib/money";

const FILTERS = [["", "All"], ["unpaid", "Unpaid"], ["overdue", "Overdue"], ["PAID", "Paid"], ["CANCELLED", "Cancelled"]];

export default async function Invoices({ searchParams }) {
  const t = await getT();
  const user = await requireUser();
  const admin = isAdmin(user);
  const { status = "" } = await searchParams;
  const now = new Date();
  const where = {
    ...(admin ? {} : { order: { salespersonId: user.id } }),
    ...(status === "unpaid" ? { status: "ISSUED" } : status === "overdue" ? { status: "ISSUED", dueDate: { lt: now } } : status ? { status } : {}),
  };
  const invoices = await db.invoice.findMany({ where, include: { customer: true, order: { include: { salesperson: true } } }, orderBy: { id: "desc" }, take: 300 });
  return (
    <div className="space-y-4">
      <h1>{admin ? "Invoices" : "My invoices"}</h1>
      <div className="flex gap-2 text-sm flex-wrap">
        {FILTERS.map(([s, label]) => (
          <Link key={s} href={s ? `/invoices?status=${s}` : "/invoices"} className={`px-3 py-1 rounded-full border ${status === s ? "bg-slate-900 text-white" : "bg-white"}`}>{label}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>{t("Invoice")}</th><th>{t("Date")}</th><th>{t("Due")}</th><th>{t("Customer")}</th>{admin && <th>{t("Salesperson")}</th>}<th>{t("Payment status")}</th><th className="num">{t("Total")}</th><th className="num">{t("Paid")}</th><th className="num">{t("Balance")}</th></tr></thead>
          <tbody>
            {invoices.map((i) => {
              const ps = payStatus(i, now);
              return (
                <tr key={i.id}>
                  <td><Link href={`/invoices/${i.id}`} className="text-blue-600 font-mono text-xs">{i.number}</Link></td>
                  <td>{fmtDate(i.date)}</td><td>{fmtDate(i.dueDate)}</td>
                  <td>{i.customer.name} <span className="text-xs text-slate-400">{custId(i.customerId)}</span></td>
                  {admin && <td>{i.order?.salesperson.name || "—"}</td>}
                  <td><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ps.cls}`}>{ps.label}</span></td>
                  <td className="num">{money(i.total)}</td><td className="num">{money(i.paid)}</td>
                  <td className="num">{i.status === "ISSUED" ? money(i.total - i.paid) : "—"}</td>
                </tr>
              );
            })}
            {!invoices.length && <tr><td colSpan={9} className="text-slate-500">{t("No invoices.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
