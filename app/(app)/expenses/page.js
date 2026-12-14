import { getT } from "@/lib/i18n-server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { money, fmtDate } from "@/lib/money";
import { ExpenseForm, DeleteExpense } from "./form";

export default async function Expenses() {
  const t = await getT();
  await requireAdmin();
  const [expenses, accounts] = await Promise.all([
    db.expense.findMany({ orderBy: { date: "desc" }, take: 300 }),
    db.account.findMany({ where: { type: "EXPENSE", active: true, code: { not: "5000" } }, orderBy: { code: "asc" } }),
  ]);
  const categories = accounts.map((a) => a.name);
  return (
    <div className="space-y-6">
      <h1>{t("Expenses & supplier payments")}</h1>
      <div className="card"><ExpenseForm categories={categories} /></div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>{t("Date")}</th><th>{t("Supplier")}</th><th>{t("Category")}</th><th>{t("Ref")}</th><th className="num">{t("Amount")}</th><th></th></tr></thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id}><td>{fmtDate(e.date)}</td><td>{e.supplier}</td><td>{e.category}</td><td>{e.reference}</td>
                <td className="num">{money(e.amount)}</td><td><DeleteExpense id={e.id} /></td></tr>
            ))}
            {!expenses.length && <tr><td colSpan={7} className="text-slate-500">{t("No expenses recorded.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
