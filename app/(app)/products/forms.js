"use client";
import { useActionState, useState } from "react";
import { saveProduct, adjustStock, importProducts } from "./actions";
import { fromSen } from "@/lib/money";
import { useT } from "@/components/I18n";

const Msg = ({ s }) => {
  const t = useT();
  return s?.error ? <p className="text-sm text-red-600">{s.error}</p> : s?.ok ? <p className="text-sm text-green-700">{t(s.message || "Saved.")}</p> : null;
};

export function ProductForm({ p }) {
  const t = useT();
  const [s, action, pending] = useActionState(saveProduct, null);
  const [unit, setUnit] = useState(p?.unit || "Unit");
  const [uoms, setUoms] = useState(p?.uoms?.length ? p.uoms.map((u) => ({ name: u.name, factor: u.factor, price: fromSen(u.price) })) : []);
  const set = (i, k, v) => setUoms((l) => l.map((u, j) => (j === i ? { ...u, [k]: v } : u)));

  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <input type="hidden" name="uoms" value={JSON.stringify(uoms)} />
      <div><label className="label">{t("Code")}</label><input name="code" defaultValue={p?.code} required className="input" /></div>
      <div><label className="label">{t("Category")}</label><input name="category" defaultValue={p?.category || ""} className="input" /></div>
      <div className="col-span-2"><label className="label">{t("Name")}</label><input name="name" defaultValue={p?.name} required className="input" /></div>

      <div className="col-span-2 text-xs font-medium text-slate-500 pt-2 border-t">{t("Units of measure")}</div>
      <div><label className="label">{t("Smallest unit (stock is counted in this)")}</label><input name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} className="input" /></div>
      <div><label className="label">{t("Price per")} {unit}</label><input name="price" defaultValue={p ? fromSen(p.price) : ""} required inputMode="decimal" className="input" /></div>

      <div className="col-span-2 space-y-2">
        {uoms.map((u, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
            <div><label className="label">{t("Unit name")}</label><input value={u.name} onChange={(e) => set(i, "name", e.target.value)} placeholder="Outer, Carton, Bale…" className="input" /></div>
            <div><label className="label">{t("Contains")} ({unit})</label><input type="number" min="2" value={u.factor} onChange={(e) => set(i, "factor", e.target.value)} className="input" /></div>
            <div><label className="label">{t("Price")}</label><input value={u.price} onChange={(e) => set(i, "price", e.target.value)} inputMode="decimal" className="input" /></div>
            <button type="button" onClick={() => setUoms((l) => l.filter((_, j) => j !== i))} className="text-red-600 text-xs pb-2">{t("Remove")}</button>
          </div>
        ))}
        <button type="button" onClick={() => setUoms((l) => [...l, { name: "", factor: "", price: "" }])} className="btn-light text-xs">+ {t("Add unit")}</button>
      </div>

      <div className="col-span-2 border-t" />
      {!p && <>
        <div><label className="label">{t("Opening stock")} ({unit})</label><input name="stock" type="number" min="0" defaultValue="0" className="input" /></div>
        <div><label className="label">{t("Cost price per")} {unit}</label><input name="cost" inputMode="decimal" className="input" /></div>
      </>}
      <div><label className="label">{t("Low-stock alert at")}</label><input name="lowStock" type="number" min="0" defaultValue={p?.lowStock ?? 5} className="input" /></div>
      {p && <div><label className="label">{t("Status")}</label><select name="active" defaultValue={p.active ? "on" : "off"} className="input"><option value="on">{t("Active")}</option><option value="off">{t("Hidden from sales")}</option></select></div>}
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>{t("Save")}</button><Msg s={s} /></div>
    </form>
  );
}

export function StockForm({ p }) {
  const t = useT();
  const [s, action, pending] = useActionState(adjustStock, null);
  const units = [{ name: p.unit, factor: 1 }, ...p.uoms];
  const [dir, setDir] = useState("in");
  const [factor, setFactor] = useState(units.at(-1).factor);
  const uName = units.find((u) => u.factor === Number(factor))?.name || p.unit;
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <input type="hidden" name="id" value={p.id} />
      <div className="col-span-2 flex gap-2">
        {[["in", t("Stock in (purchase)")], ["out", t("Stock out (damage / loss)")]].map(([v, l]) => (
          <label key={v} className={`flex-1 text-center cursor-pointer rounded-lg border px-3 py-2 text-sm ${dir === v ? "bg-slate-900 text-white" : "bg-white"}`}>
            <input type="radio" name="direction" value={v} checked={dir === v} onChange={() => setDir(v)} className="hidden" />{l}
          </label>
        ))}
      </div>
      <div><label className="label">{t("Unit")}</label>
        <select name="factor" value={factor} onChange={(e) => setFactor(e.target.value)} className="input">
          {units.map((u) => <option key={u.name} value={u.factor}>{u.name}{u.factor > 1 ? ` (${u.factor} ${p.unit})` : ""}</option>)}
        </select></div>
      <div><label className="label">{t("Quantity")}</label><input name="qty" type="number" min="1" required className="input" /></div>
      {dir === "in" && <div><label className="label">{t("Cost price per")} {uName}</label>
        <input name="cost" key={factor} defaultValue={fromSen(p.cost * factor)} required inputMode="decimal" className="input" /></div>}
      <div><label className="label">{t("Supplier invoice / ref")}</label><input name="ref" className="input" /></div>
      <div className={dir === "in" ? "col-span-2" : ""}><label className="label">{t("Reason")}</label>
        <input name="reason" placeholder={dir === "in" ? t("Stock received") : t("Damaged, expired, lost…")} required={dir === "out"} className="input" /></div>
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>{dir === "in" ? t("Receive stock") : t("Remove stock")}</button><Msg s={s} /></div>
    </form>
  );
}

export function ImportForm() {
  const t = useT();
  const [s, action, pending] = useActionState(importProducts, null);
  return (
    <form action={action} className="space-y-3">
      <p className="text-xs text-slate-500">{t("Columns")}: <code>code,name,category,unit,price,cost,stock,uoms</code> — uoms {t("example")}: <code>Outer:10:60.50|Carton:50:290</code>. {t("Existing codes are updated (stock is not changed).")}</p>
      <input type="file" name="file" accept=".csv" className="text-sm" />
      <div className="flex items-center gap-3"><button className="btn" disabled={pending}>{t("Import")}</button><Msg s={s} /></div>
      {s?.errors?.length > 0 && <ul className="text-xs text-red-600">{s.errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul>}
    </form>
  );
}
