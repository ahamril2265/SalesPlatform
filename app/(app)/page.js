import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money } from "@/lib/money";
import { Stat, Badge } from "@/components/ui";

export default async function Dashboard() {
  const t = await getT();
  const user = await requireUser();
  const admin = isAdmin(user);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const mine = admin ? {} : { salespersonId: user.id };

  const [byStatus, monthSales, products, recent] = await Promise.all([
    db.order.groupBy({ by: ["status"], where: mine, _count: true }),
    db.invoice.aggregate({ where: { date: { gte: monthStart }, status: { not: "CANCELLED" }, ...(admin ? {} : { order: { salespersonId: user.id } }) }, _sum: { subtotal: true } }),
    db.product.findMany({ where: { active: true }, select: { id: true, name: true, unit: true, stock: true, reserved: true, lowStock: true } }),
    db.order.findMany({ where: mine, include: { customer: true }, orderBy: { updatedAt: "desc" }, take: 8 }),
  ]);
  const count = Object.fromEntries(byStatus.map((s) => [s.status, s._count]));
  const low = products.filter((p) => p.stock - p.reserved <= p.lowStock);
  let receivable = null;
  if (admin) {
    const a = await db.invoice.aggregate({ where: { status: "ISSUED" }, _sum: { total: true, paid: true } });
    const overdue = await db.invoice.aggregate({ where: { status: "ISSUED", dueDate: { lt: new Date() } }, _sum: { total: true, paid: true } });
    receivable = { total: (a._sum.total || 0) - (a._sum.paid || 0), overdue: (overdue._sum.total || 0) - (overdue._sum.paid || 0) };
  }

  return (
    <div className="space-y-6">
      <h1>{t("Hello")}, {user.name}</h1>
      <div className="grid md:grid-cols-4 gap-4">
        <Stat label={admin ? "Sales this month" : "My sales this month"} value={money(monthSales._sum.subtotal)} />
        {admin
          ? <Link href="/review"><Stat label={t("Orders waiting for review")} value={count.SUBMITTED || 0} sub={`${count.APPROVED || 0} approved, not yet invoiced`} /></Link>
          : <Stat label={t("My orders pending")} value={(count.SUBMITTED || 0) + (count.APPROVED || 0)} sub={`${count.REJECTED || 0} rejected · ${count.DRAFT || 0} drafts`} />}
        {admin && <Link href="/reports"><Stat label={t("Owed by customers")} value={money(receivable.total)} sub={`${money(receivable.overdue)} overdue`} /></Link>}
        <Link href="/products"><Stat label={t("Low / out of stock")} value={low.length} /></Link>
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex justify-between items-center"><h2>{t("Recent orders")}</h2><Link href="/orders/new" className="btn">{t("+ New order")}</Link></div>
          <table className="tbl"><tbody>{recent.map((o) => (
            <tr key={o.id}><td><Link href={`/orders/${o.id}`} className="text-blue-600 font-mono text-xs">{o.number}</Link></td><td>{o.customer.name}</td><td><Badge t={t} s={o.status} /></td><td className="num">{money(o.total)}</td></tr>
          ))}{!recent.length && <tr><td className="text-slate-500">{t("No orders yet.")}</td></tr>}</tbody></table>
        </div>
        <div className="card">
          <h2>{t("Stock alerts")}</h2>
          <table className="tbl"><tbody>{low.slice(0, 10).map((p) => (
            <tr key={p.id}><td>{p.name}</td><td className={`num ${p.stock - p.reserved <= 0 ? "text-red-600" : "text-amber-700"}`}>{Math.max(0, p.stock - p.reserved)} {p.unit}</td></tr>
          ))}{!low.length && <tr><td className="text-slate-500">{t("All products well stocked.")}</td></tr>}</tbody></table>
        </div>
      </div>
    </div>
  );
}
