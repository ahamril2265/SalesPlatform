import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, fmtDate } from "@/lib/money";
import { Badge } from "@/components/ui";

export default async function Orders({ searchParams }) {
  const t = await getT();
  const user = await requireUser();
  const { status } = await searchParams;
  const orders = await db.order.findMany({
    where: { ...(isAdmin(user) ? {} : { salespersonId: user.id }), ...(status ? { status } : {}) },
    include: { customer: true, salesperson: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="mb-0">{t("Orders")}</h1><Link href="/orders/new" className="btn">{t("+ New order")}</Link></div>
      <div className="flex gap-2 text-sm flex-wrap">
        {["", "DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "INVOICED"].map((s) => (
          <Link key={s} href={s ? `/orders?status=${s}` : "/orders"} className={`px-3 py-1 rounded-full border ${status === s || (!status && !s) ? "bg-slate-900 text-white" : "bg-white"}`}>{s || "All"}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>{t("Order")}</th><th>{t("Date")}</th><th>{t("Customer")}</th>{isAdmin(user) && <th>{t("Salesperson")}</th>}<th>{t("Status")}</th><th className="num">{t("Total")}</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/orders/${o.id}`} className="text-blue-600 font-mono text-xs">{o.number}</Link></td>
                <td>{fmtDate(o.createdAt)}</td><td>{o.customer.name}</td>
                {isAdmin(user) && <td>{o.salesperson.name}</td>}
                <td><Badge t={t} s={o.status} /></td><td className="num">{money(o.total)}</td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan={6} className="text-slate-500">{t("No orders yet.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
