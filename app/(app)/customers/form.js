"use client";
import { useActionState } from "react";
import { saveCustomer } from "./actions";
import { fromSen } from "@/lib/money";

export function CustomerForm({ c, admin }) {
  const [s, action, pending] = useActionState(saveCustomer, null);
  const F = (name, label, span) => (
    <div className={span ? "col-span-2" : ""}><label className="label">{label}</label><input name={name} defaultValue={c?.[name] || ""} className="input" required={name === "name"} /></div>
  );
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      {c && <input type="hidden" name="id" value={c.id} />}
      {F("name", "Name", true)}{F("regNo", "Company reg. no.")}{F("sstNo", "Tax / TIN no.")}{F("phone", "Phone")}{F("email", "Email")}{F("address", "Address", true)}
      {admin && <>
        <div><label className="label">Credit limit (BND, 0 = none)</label><input name="creditLimit" defaultValue={c ? fromSen(c.creditLimit) : "0"} className="input" /></div>
        <div><label className="label">Payment terms (days)</label><input name="termsDays" type="number" min="0" defaultValue={c?.termsDays ?? 30} className="input" /></div>
      </>}
      <div className="col-span-2 flex items-center gap-3">
        <button className="btn" disabled={pending}>Save</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}
        {s?.ok && <span className="text-sm text-green-700">Saved.</span>}
      </div>
    </form>
  );
}
