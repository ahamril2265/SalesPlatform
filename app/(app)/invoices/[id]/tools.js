"use client";
import { useActionState, useState, useTransition } from "react";
import { recordPayment, cancelInvoice } from "../actions";
import { fromSen } from "@/lib/money";

export const PrintButton = () => <button className="btn-light" onClick={() => window.print()}>Print / Save PDF</button>;

export function PaymentForm({ id, balance, accounts = [] }) {
  const [s, action, pending] = useActionState(recordPayment, null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <input type="hidden" name="invoiceId" value={id} />
      <div><label className="label">Amount (BND)</label><input name="amount" defaultValue={fromSen(balance)} className="input" /></div>
      <div><label className="label">Date</label><input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
      <div><label className="label">Method</label><select name="method" className="input">{["Bank transfer", "Cash", "Cheque", "Card", "Online banking"].map((m) => <option key={m}>{m}</option>)}</select></div>
      <div><label className="label">Reference</label><input name="reference" className="input" /></div>
      <div className="col-span-2"><label className="label">Received into (account name)</label>
        <input name="account" list="pay-accounts" required placeholder="e.g. BIBD Current Account, Cash in hand" className="input" />
        <datalist id="pay-accounts">{accounts.map((a) => <option key={a} value={a} />)}</datalist></div>
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>Save payment</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}{s?.ok && <span className="text-sm text-green-700">Recorded.</span>}</div>
    </form>
  );
}

export function CancelInvoice({ id }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button className="btn-light text-red-600" disabled={pending} onClick={() => {
        const reason = prompt("Reason for cancelling? A credit note will be issued and stock returned.");
        if (reason) start(async () => { const r = await cancelInvoice(id, reason); if (r?.error) setError(r.error); });
      }}>Cancel invoice</button>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </>
  );
}
