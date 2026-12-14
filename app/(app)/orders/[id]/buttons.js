"use client";
import { useT } from "@/components/I18n";
import { useState, useTransition } from "react";
import { approveOrder, rejectOrder, invoiceOrder, deleteDraft } from "../actions";

export function AdminActions({ id, status }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const run = (fn) => start(async () => { setError(""); const r = await fn(); if (r?.error) setError(r.error); else setRejecting(false); });

  return (
    <div className="flex gap-2 items-center flex-wrap">
      {status === "SUBMITTED" && <button className="btn" disabled={pending} onClick={() => run(() => approveOrder(id))}>{t("Approve")}</button>}
      {status === "APPROVED" && <button className="btn" disabled={pending} onClick={() => run(() => invoiceOrder(id))}>{t("Create invoice")}</button>}
      {["SUBMITTED", "APPROVED"].includes(status) && !rejecting && <button className="btn-light" onClick={() => setRejecting(true)}>{t("Reject")}</button>}
      {rejecting && <>
        <input className="input w-72" placeholder={t("Reason for rejection")} value={reason} onChange={(e) => setReason(e.target.value)} />
        <button className="btn-danger" disabled={pending} onClick={() => run(() => rejectOrder(id, reason))}>{t("Confirm reject")}</button>
      </>}
      {error && <span className="text-sm text-red-600">{error}</span>}
    </div>
  );
}

export function DeleteDraft({ id }) {
  const t = useT();
  const [pending, start] = useTransition();
  return <button className="btn-light text-red-600" disabled={pending} onClick={() => confirm("Delete this order?") && start(() => deleteDraft(id))}>{t("Delete")}</button>;
}
