"use client";
import { useActionState, useTransition } from "react";
import { addAdjustment, deleteAdjustment, updateLotCost } from "./actions";
import { fromSen } from "@/lib/money";
import { useT } from "@/components/I18n";

export function AdjustmentForm({ accounts }) {
  const t = useT();
  const [s, action, pending] = useActionState(addAdjustment, null);
  return (
    <form action={action} className="grid md:grid-cols-5 gap-3 items-end no-print">
      <div><label className="label">{t("Date")}</label><input type="date" name="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
      <div className="md:col-span-2"><label className="label">{t("Account")}</label>
        <select name="accountId" defaultValue="" required className="input"><option value="" disabled>{t("Choose…")}</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name} ({t(a.type[0] + a.type.slice(1).toLowerCase())})</option>)}</select></div>
      <div><label className="label">{t("Amount (− to reduce)")}</label><input name="amount" required inputMode="decimal" className="input" /></div>
      <div className="md:col-span-5"><label className="label">{t("Reason")}</label><input name="reason" required placeholder={t("e.g. Correct expense posted twice, interest received")} className="input" /></div>
      <div className="md:col-span-5 flex items-center gap-3"><button className="btn" disabled={pending}>{t("Add adjustment")}</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}{s?.ok && <span className="text-sm text-green-700">{t("Saved.")}</span>}</div>
    </form>
  );
}

export function DeleteAdjustment({ id }) {
  const t = useT();
  const [pending, start] = useTransition();
  return <button className="text-xs text-red-600 no-print" disabled={pending} onClick={() => confirm(t("Delete this adjustment?")) && start(() => deleteAdjustment(id))}>{t("Delete")}</button>;
}

export function LotCostForm({ lot }) {
  const t = useT();
  const [s, action, pending] = useActionState(updateLotCost, null);
  return (
    <form action={action} className="flex gap-1 items-center no-print">
      <input type="hidden" name="id" value={lot.id} />
      <input name="unitCost" defaultValue={fromSen(lot.unitCost)} className="input w-20 py-1 text-xs text-right" />
      <input name="reason" placeholder={t("Reason")} className="input w-28 py-1 text-xs" />
      <button className="btn-light text-xs py-1" disabled={pending}>{t("Update")}</button>
      {s?.error && <span className="text-xs text-red-600">{s.error}</span>}{s?.ok && <span className="text-xs text-green-700">✓</span>}
    </form>
  );
}
