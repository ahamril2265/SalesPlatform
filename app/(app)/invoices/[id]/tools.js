"use client";
import { useActionState, useState, useTransition } from "react";
import { recordPayment, cancelInvoice, verifyPayment, rejectPayment } from "../actions";
import { fromSen } from "@/lib/money";
import { useT } from "@/components/I18n";

export const METHODS = ["Bank transfer", "Cash", "Cheque", "Card", "Online banking"];

export function PrintButton() {
  const t = useT();
  return <button className="btn-light" onClick={() => window.print()}>{t("Print / Save PDF")}</button>;
}

export function PaymentForm({ id, balance, accounts = [], admin }) {
  const t = useT();
  const [s, action, pending] = useActionState(recordPayment, null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <input type="hidden" name="invoiceId" value={id} />
      <div><label className="label">{t("Amount")}</label><input name="amount" defaultValue={fromSen(balance)} className="input" /></div>
      <div><label className="label">{t("Date")}</label><input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" /></div>
      <div><label className="label">{t("Method")}</label><select name="method" className="input">{METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}</select></div>
      <div><label className="label">{t("Reference")}</label><input name="reference" className="input" /></div>
      <div className="col-span-2"><label className="label">{t("Received into")}</label>
        <select name="accountId" required defaultValue="" className="input">
          <option value="" disabled>{t("Choose account…")}</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
        </select></div>
      {!admin && <p className="col-span-2 text-xs text-slate-500">{t("An admin will verify this payment before it counts against the invoice.")}</p>}
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>{admin ? t("Save payment") : t("Submit payment for verification")}</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}{s?.ok && <span className="text-sm text-green-700">{t(s.message)}</span>}</div>
    </form>
  );
}

export function VerifyButtons({ id }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn) => start(async () => { setError(""); const r = await fn(); if (r?.error) setError(r.error); });
  return (
    <span className="inline-flex gap-2 items-center">
      <button className="btn text-xs py-1" disabled={pending} onClick={() => run(() => verifyPayment(id))}>{t("Verify")}</button>
      <button className="btn-light text-xs py-1 text-red-600" disabled={pending} onClick={() => {
        const reason = prompt(t("Reason for rejecting this payment?"));
        if (reason) run(() => rejectPayment(id, reason));
      }}>{t("Reject")}</button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}

export function CancelInvoice({ id }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button className="btn-light text-red-600" disabled={pending} onClick={() => {
        const reason = prompt(t("Reason for cancelling? A credit note will be issued and stock returned."));
        if (reason) start(async () => { const r = await cancelInvoice(id, reason); if (r?.error) setError(r.error); });
      }}>{t("Cancel invoice")}</button>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </>
  );
}
