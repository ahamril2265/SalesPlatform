import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { rm, fmtDate } from "@/lib/money";
import { ExpenseForm, DeleteExpense } from "./form";

export default async function Expenses() {
  await requireAdmin();
  const expenses = await db.expense.findMany({ orderBy: { date: "desc" }, take: 300 });
  const categories = [...new Set(["Purchases", "Rent", "Salaries", "Utilities", "Transport", "Marketing", "General", ...expenses.map((e) => e.category)])];
  return (
    <div className="space-y-6">
      <h1>Expenses & supplier payments</h1>
      <div className="card"><ExpenseForm categories={categories} /></div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Date</th><th>Supplier</th><th>Category</th><th>Ref</th><th className="num">Amount</th><th className="num">Tax</th><th></th></tr></thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id}><td>{fmtDate(e.date)}</td><td>{e.supplier}</td><td>{e.category}</td><td>{e.reference}</td>
                <td className="num">{rm(e.amount)}</td><td className="num">{rm(e.tax)}</td><td><DeleteExpense id={e.id} /></td></tr>
            ))}
            {!expenses.length && <tr><td colSpan={7} className="text-slate-500">No expenses recorded.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
