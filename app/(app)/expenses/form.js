"use client";
import { useActionState, useTransition } from "react";
import { addExpense, deleteExpense } from "./actions";

export function ExpenseForm({ categories }) {
  const [s, action, pending] = useActionState(addExpense, null);
  return (
    <form action={action} className="grid md:grid-cols-4 gap-3">
      <div><label className="label">Date</label><input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
      <div><label className="label">Supplier / payee</label><input name="supplier" required className="input" /></div>
      <div><label className="label">Category</label><input name="category" list="cats" defaultValue="Purchases" className="input" />
        <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
      <div><label className="label">Bill / ref no.</label><input name="reference" className="input" /></div>
      <div><label className="label">Amount before tax (RM)</label><input name="amount" required className="input" /></div>
      <div><label className="label">Tax paid (RM)</label><input name="tax" defaultValue="0" className="input" /></div>
      <div className="md:col-span-2"><label className="label">Notes</label><input name="notes" className="input" /></div>
      <div className="md:col-span-4 flex items-center gap-3"><button className="btn" disabled={pending}>Add expense</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}{s?.ok && <span className="text-sm text-green-700">Added.</span>}</div>
    </form>
  );
}

export function DeleteExpense({ id }) {
  const [pending, start] = useTransition();
  return <button className="text-xs text-red-600" disabled={pending} onClick={() => confirm("Delete this expense?") && start(() => deleteExpense(id))}>Delete</button>;
}
