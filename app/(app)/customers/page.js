import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, custId } from "@/lib/money";
import { CustomerForm } from "./form";

export default async function Customers({ searchParams }) {
  const t = await getT();
  const user = await requireUser();
  const admin = isAdmin(user);
  const { edit } = await searchParams;
  const customers = await db.customer.findMany({ orderBy: { name: "asc" } });
  const owed = admin
    ? Object.fromEntries((await db.invoice.groupBy({ by: ["customerId"], where: { status: "ISSUED" }, _sum: { total: true, paid: true } }))
        .map((g) => [g.customerId, (g._sum.total || 0) - (g._sum.paid || 0)]))
    : {};
  const editing = admin && edit ? customers.find((c) => c.id === Number(edit)) : null;
  return (
    <div className="space-y-6">
      <h1>{t("Customers")}</h1>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>{t("Name")}</th><th>{t("Phone")}</th><th>{t("Customer ID")}</th><th className="num">{t("Terms")}</th>
            {admin && <><th className="num">{t("Credit limit")}</th><th className="num">{t("Outstanding")}</th><th></th></>}</tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td><td>{c.phone}</td><td className="font-mono text-xs">{custId(c.id)}</td><td className="num">{c.termsDays} days</td>
                {admin && <>
                  <td className="num">{c.creditLimit ? money(c.creditLimit) : "—"}</td>
                  <td className={`num ${c.creditLimit && owed[c.id] > c.creditLimit ? "text-red-600 font-medium" : ""}`}>{money(owed[c.id] || 0)}</td>
                  <td><Link href={`/customers?edit=${c.id}`} className="text-blue-600 text-xs">{t("Edit")}</Link></td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card max-w-2xl">
        <h2>{editing ? `Edit ${editing.name}` : "Add customer"}</h2>
        <CustomerForm key={editing?.id || "new"} c={editing} admin={admin} />
      </div>
    </div>
  );
}
