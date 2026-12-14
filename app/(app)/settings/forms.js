"use client";
import { useActionState } from "react";
import { saveSettings, saveAccount } from "./actions";
import { useT } from "@/components/I18n";
import { LANGS } from "@/lib/i18n-langs";

const Msg = ({ s }) => {
  const t = useT();
  return s?.error ? <span className="text-sm text-red-600">{s.error}</span> : s?.ok ? <span className="text-sm text-green-700">{t("Saved.")}</span> : null;
};

export function SettingsForm({ s }) {
  const t = useT();
  const [st, action, pending] = useActionState(saveSettings, null);
  const F = ({ k, label, type = "text", span, hint }) => (
    <div className={span ? "md:col-span-2" : ""}>
      <label className="label">{t(label)}</label>
      <input name={k} type={type} defaultValue={s[k]} className="input" />
      {hint && <p className="text-xs text-slate-500 mt-1">{t(hint)}</p>}
    </div>
  );
  return (
    <form action={action} className="space-y-6">
      <section className="card grid md:grid-cols-2 gap-3">
        <h2 className="md:col-span-2">{t("Company")}</h2>
        <F k="companyName" label="Company name" />
        <F k="companyRegNo" label="Registration no." />
        <F k="companyDetail" label="Address, phone and email (printed on invoices)" span />
        <div className="md:col-span-2"><label className="label">{t("Invoice footer (bank details, terms, thank-you note)")}</label>
          <textarea name="invoiceFooter" defaultValue={s.invoiceFooter} rows={3} className="input" /></div>
      </section>
      <section className="card grid md:grid-cols-2 gap-3">
        <h2 className="md:col-span-2">{t("Currency & language")}</h2>
        <F k="currencyCode" label="Currency code" hint="e.g. BND, SGD, MYR" />
        <F k="currencySymbol" label="Currency symbol" hint="e.g. B$, S$, RM" />
        <div><label className="label">{t("Default language")}</label>
          <select name="defaultLanguage" defaultValue={s.defaultLanguage} className="input">{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
          <p className="text-xs text-slate-500 mt-1">{t("Each user can still pick their own language.")}</p></div>
      </section>
      <section className="card grid md:grid-cols-3 gap-3">
        <h2 className="md:col-span-3">{t("Sales")}</h2>
        <F k="defaultTermsDays" label="Default payment terms (days)" type="number" />
        <F k="maxSalesDiscount" label="Max discount a salesperson can give (%)" type="number" />
        <F k="defaultLowStock" label="Default low-stock alert" type="number" />
      </section>
      <div className="flex items-center gap-3"><button className="btn" disabled={pending}>{t("Save settings")}</button><Msg s={st} /></div>
    </form>
  );
}

export function AccountForm({ a }) {
  const t = useT();
  const [st, action, pending] = useActionState(saveAccount, null);
  return (
    <form action={action} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div><label className="label">{t("Code")}</label><input name="code" defaultValue={a?.code} required className="input" /></div>
      <div className="md:col-span-2"><label className="label">{t("Account name")}</label><input name="name" defaultValue={a?.name} required className="input" /></div>
      <div><label className="label">{t("Type")}</label>
        <select name="type" defaultValue={a?.type || "ASSET"} className="input">
          {["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"].map((x) => <option key={x} value={x}>{t(x[0] + x.slice(1).toLowerCase())}</option>)}
        </select></div>
      <label className="flex items-center gap-2 text-sm pb-2"><input type="checkbox" name="isPayment" defaultChecked={a?.isPayment} /> {t("Receives payments")}</label>
      {a && <div><label className="label">{t("Status")}</label><select name="active" defaultValue={a.active ? "on" : "off"} className="input"><option value="on">{t("Active")}</option><option value="off">{t("Inactive")}</option></select></div>}
      <div className="col-span-2 md:col-span-6 flex items-center gap-3"><button className="btn" disabled={pending}>{a ? t("Save account") : t("Add account")}</button><Msg s={st} /></div>
    </form>
  );
}
