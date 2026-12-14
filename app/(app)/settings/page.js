import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n-server";
import { SettingsForm, AccountForm } from "./forms";

export default async function SettingsPage({ searchParams }) {
  const [, t, s] = await Promise.all([requireAdmin(), getT(), getSettings()]);
  const { account } = await searchParams;
  const accounts = await db.account.findMany({ orderBy: { code: "asc" } });
  const editing = account ? accounts.find((a) => a.id === Number(account)) : null;
  return (
    <div className="space-y-6">
      <h1>{t("Business Settings")}</h1>
      <SettingsForm s={s} />

      <div id="coa" className="card overflow-x-auto scroll-mt-4">
        <h2>{t("Chart of Accounts")}</h2>
        <p className="text-xs text-slate-500 mb-3">{t("Accounts ticked “Receives payments” appear in the “Received into” list when recording a payment. Income and expense accounts can be used for adjustments in Financial Audit.")}</p>
        <table className="tbl">
          <thead><tr><th>{t("Code")}</th><th>{t("Account name")}</th><th>{t("Type")}</th><th>{t("Receives payments")}</th><th>{t("Status")}</th><th></th></tr></thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id} className={a.active ? "" : "text-slate-400"}>
                <td className="font-mono text-xs">{a.code}</td><td>{a.name}</td><td>{t(a.type[0] + a.type.slice(1).toLowerCase())}</td>
                <td>{a.isPayment ? "✓" : ""}</td><td>{a.active ? t("Active") : t("Inactive")}</td>
                <td><Link href={`/settings?account=${a.id}#coa`} className="text-blue-600 text-xs">{t("Edit")}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 pt-4 border-t">
          <div className="flex justify-between"><h3 className="font-medium mb-2">{editing ? `${t("Edit")} ${editing.code}` : t("Add account")}</h3>
            {editing && <Link href="/settings#coa" className="text-xs text-blue-600">+ {t("Add account")}</Link>}</div>
          <AccountForm key={editing?.id || "new"} a={editing} />
        </div>
      </div>
    </div>
  );
}
