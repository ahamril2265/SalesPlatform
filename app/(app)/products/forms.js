"use client";
import { useActionState } from "react";
import { saveProduct, adjustStock, importProducts } from "./actions";
import { fromSen } from "@/lib/money";

const Msg = ({ s }) => s?.error ? <p className="text-sm text-red-600">{s.error}</p> : s?.ok ? <p className="text-sm text-green-700">{s.message || "Saved."}</p> : null;

export function ProductForm({ p }) {
  const [s, action, pending] = useActionState(saveProduct, null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div><label className="label">Code</label><input name="code" defaultValue={p?.code} required className="input" /></div>
      <div><label className="label">Category</label><input name="category" defaultValue={p?.category || ""} className="input" /></div>
      <div className="col-span-2"><label className="label">Name</label><input name="name" defaultValue={p?.name} required className="input" /></div>
      <div className="col-span-2 text-xs font-medium text-slate-500 pt-2 border-t">Base unit (stock is counted in this)</div>
      <div><label className="label">Base unit name</label><input name="unit" defaultValue={p?.unit || "Unit"} className="input" /></div>
      <div></div>
      <div><label className="label">Selling price per unit (BND)</label><input name="price" defaultValue={p ? fromSen(p.price) : ""} required inputMode="decimal" className="input" /></div>
      <div><label className="label">Unit cost (BND)</label><input name="cost" defaultValue={p ? fromSen(p.cost) : ""} inputMode="decimal" className="input" /></div>
      {[["outer", "Outer"], ["carton", "Carton"]].map(([k, n]) => {
        const u = p?.uoms?.find((x) => x.name === n);
        return [
          <div key={k + "q"}><label className="label">{n}: units inside (blank = not sold)</label><input name={`${k}_qty`} type="number" min="0" defaultValue={u?.factor || ""} className="input" /></div>,
          <div key={k + "p"}><label className="label">{n} price (BND)</label><input name={`${k}_price`} defaultValue={u ? fromSen(u.price) : ""} inputMode="decimal" className="input" /></div>,
        ];
      })}
      <div className="col-span-2 border-t" />
      <div><label className="label">Low-stock alert at</label><input name="lowStock" type="number" min="0" defaultValue={p?.lowStock ?? 5} className="input" /></div>
      {!p && <div><label className="label">Opening stock (base units)</label><input name="stock" type="number" min="0" defaultValue="0" className="input" /></div>}
      {p && <div><label className="label">Status</label><select name="active" defaultValue={p.active ? "on" : "off"} className="input"><option value="on">Active</option><option value="off">Hidden from sales</option></select></div>}
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>Save</button><Msg s={s} /></div>
    </form>
  );
}

export function StockForm({ id }) {
  const [s, action, pending] = useActionState(adjustStock, null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <input type="hidden" name="id" value={id} />
      <div><label className="label">Quantity (+ in / − out)</label><input name="qty" type="number" required className="input" /></div>
      <div><label className="label">Reason</label><input name="reason" placeholder="Goods received, damaged…" required className="input" /></div>
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>Adjust</button><Msg s={s} /></div>
    </form>
  );
}

export function ImportForm() {
  const [s, action, pending] = useActionState(importProducts, null);
  return (
    <form action={action} className="space-y-3">
      <p className="text-xs text-slate-500">Columns: <code>code,name,category,unit,price,cost,stock,outer_qty,outer_price,carton_qty,carton_price</code>. Stock is in base units. Existing codes are updated (stock is not changed for existing products).</p>
      <input type="file" name="file" accept=".csv" className="text-sm" />
      <div className="flex items-center gap-3"><button className="btn" disabled={pending}>Import</button><Msg s={s} /></div>
      {s?.errors?.length > 0 && <ul className="text-xs text-red-600">{s.errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul>}
    </form>
  );
}
