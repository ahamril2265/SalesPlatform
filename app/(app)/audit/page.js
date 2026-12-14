import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export default async function Audit({ searchParams }) {
  const t = await getT();
  await requireAdmin();
  const { entity } = await searchParams;
  const logs = await db.auditLog.findMany({ where: entity ? { entity } : {}, include: { user: true }, orderBy: { id: "desc" }, take: 500 });
  return (
    <div className="space-y-4">
      <h1>{t("Audit log")}</h1>
      <form className="flex gap-2"><select name="entity" defaultValue={entity || ""} className="input max-w-xs">
        <option value="">{t("All records")}</option>{["order", "invoice", "product", "customer", "expense", "user"].map((e) => <option key={e}>{e}</option>)}
      </select><button className="btn">{t("Filter")}</button></form>
      <div className="card overflow-x-auto">
        <table className="tbl text-xs">
          <thead><tr><th>{t("When")}</th><th>{t("Who")}</th><th>{t("Action")}</th><th>{t("Record")}</th><th>{t("Detail")}</th></tr></thead>
          <tbody>{logs.map((l) => (
            <tr key={l.id}><td className="whitespace-nowrap">{l.createdAt.toLocaleString("en-GB")}</td><td>{l.user?.name || "—"}</td>
              <td>{l.action}</td><td>{l.entity} {l.entityId}</td><td className="font-mono break-all max-w-md">{l.detail}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
