import Link from "next/link";
import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { UserForm } from "./form";

export default async function Users({ searchParams }) {
  const t = await getT();
  await requireAdmin();
  const { edit } = await searchParams;
  const users = await db.user.findMany({ orderBy: { name: "asc" } });
  const editing = edit ? users.find((u) => u.id === Number(edit)) : null;
  return (
    <div className="space-y-6">
      <h1>{t("Users")}</h1>
      <div className="card">
        <table className="tbl">
          <thead><tr><th>{t("Name")}</th><th>{t("Email")}</th><th>{t("Role")}</th><th>{t("Status")}</th><th></th></tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.role === "ADMIN" ? "Admin" : "Salesperson"}</td>
              <td>{u.active ? "Active" : <span className="text-red-600">{t("Disabled")}</span>}</td>
              <td><Link href={`/users?edit=${u.id}`} className="text-blue-600 text-xs">{t("Edit")}</Link></td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="card max-w-xl"><h2>{editing ? `Edit ${editing.name}` : "Add user"}</h2><UserForm key={editing?.id || "new"} u={editing} /></div>
    </div>
  );
}
