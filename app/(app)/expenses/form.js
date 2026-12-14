"use client";
import { useT } from "@/components/I18n";
import { useActionState, useTransition } from "react";
import { addExpense, deleteExpense } from "./actions";

export function ExpenseForm({ categories }) {
  const t = useT();
  const [s, action, pending] = useActionState(addExpense, null);
  return (
    <form action={action} className="grid md:grid-cols-4 gap-3">
      <div><label className="label">{t("Date")}</label><input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
      <div><label className="label">{t("Supplier / payee")}</label><input name="supplier" required className="input" /></div>
      <div><label className="label">{t("Category")}</label><select name="category" required className="input">{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
      <div><label className="label">{t("Bill / ref no.")}</label><input name="reference" className="input" /></div>
      <div><label className="label">{t("Amount")}</label><input name="amount" required className="input" /></div>
      <div className="md:col-span-2"><label className="label">{t("Notes")}</label><input name="notes" className="input" /></div>
      <div className="md:col-span-4 flex items-center gap-3"><button className="btn" disabled={pending}>{t("Add expense")}</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}{s?.ok && <span className="text-sm text-green-700">{t("Added.")}</span>}</div>
    </form>
  );
}

export function DeleteExpense({ id }) {
  const t = useT();
  const [pending, start] = useTransition();
  return <button className="text-xs text-red-600" disabled={pending} onClick={() => confirm("Delete this expense?") && start(() => deleteExpense(id))}>{t("Delete")}</button>;
}
