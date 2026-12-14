import Link from "next/link";
import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, fmtDate, lineCalc } from "@/lib/money";
import { Badge } from "@/components/ui";
import { AdminActions, DeleteDraft } from "./buttons";

export default async function OrderPage({ params }) {
  const t = await getT();
  const user = await requireUser();
  const o = await db.order.findUnique({
    where: { id: Number((await params).id) },
    include: { customer: true, salesperson: true, lines: { include: { product: true } }, invoice: true },
  });
  if (!o || (o.salespersonId !== user.id && !isAdmin(user))) notFound();

  let credit = null;
  if (isAdmin(user) && o.customer.creditLimit) {
    const agg = await db.invoice.aggregate({ where: { customerId: o.customerId, status: "ISSUED" }, _sum: { total: true, paid: true } });
    const owed = (agg._sum.total || 0) - (agg._sum.paid || 0);
    credit = { owed, over: owed + o.total > o.customer.creditLimit };
  }
  const editable = ["DRAFT", "REJECTED"].includes(o.status);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="mb-0">{o.number}</h1><Badge t={t} s={o.status} />
        {o.invoice && <Link href={`/invoices/${o.invoice.id}`} className="text-blue-600 text-sm">Invoice {o.invoice.number} →</Link>}
      </div>
      {o.status === "REJECTED" && <div className="card border-red-200 bg-red-50 text-sm"><b>{t("Rejected:")}</b> {o.rejectReason}</div>}
      <div className="card grid md:grid-cols-3 gap-4 text-sm">
        <div><div className="label">{t("Customer")}</div>{o.customer.name}<div className="text-slate-500">{o.customer.phone}</div></div>
        <div><div className="label">{t("Salesperson")}</div>{o.salesperson.name}</div>
        <div><div className="label">{t("Created")}</div>{fmtDate(o.createdAt)}</div>
        {o.notes && <div className="md:col-span-3"><div className="label">{t("Notes")}</div>{o.notes}</div>}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>{t("Product")}</th><th className="num">{t("Qty")}</th><th>{t("UOM")}</th><th className="num">{t("Price")}</th><th className="num">{t("Disc")}</th><th className="num">{t("Amount")}</th>{o.status === "SUBMITTED" && <th className="num">{t("Available")}</th>}</tr></thead>
          <tbody>
            {o.lines.map((l) => {
              const c = lineCalc(l);
              const avail = l.product.stock - l.product.reserved;
              const need = l.qty * l.factor;
              return (
                <tr key={l.id}>
                  <td>{l.product.code} · {l.product.name}</td><td className="num">{l.qty}</td><td>{l.uom}{l.factor > 1 ? ` (${l.factor})` : ""}</td><td className="num">{money(l.price)}</td>
                  <td className="num">{l.discount}%</td><td className="num">{money(c.amount)}</td>
                  {o.status === "SUBMITTED" && <td className={`num ${need > avail ? "text-red-600 font-medium" : "text-green-700"}`}>{avail} {l.product.unit}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="text-right text-sm mt-3 space-y-1">
          <div className="text-lg font-semibold">Total {money(o.total)}</div>
        </div>
      </div>
      {credit?.over && <div className="card border-amber-300 bg-amber-50 text-sm">⚠ Credit limit warning: customer already owes {money(credit.owed)}; this order takes them over their limit of {money(o.customer.creditLimit)}.</div>}
      <div className="flex gap-2 flex-wrap">
        {editable && <Link href={`/orders/${o.id}/edit`} className="btn">{t("Edit / resubmit")}</Link>}
        {isAdmin(user) && o.status === "SUBMITTED" && <Link href={`/orders/${o.id}/edit`} className="btn-light">{t("Edit order")}</Link>}
        {editable && <DeleteDraft id={o.id} />}
        {isAdmin(user) && <AdminActions id={o.id} status={o.status} />}
      </div>
    </div>
  );
}
