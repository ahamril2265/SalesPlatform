"use client";
import { useT } from "@/components/I18n";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOrder } from "./actions";
import { money, lineCalc, totals } from "@/lib/money";
import { uomsFor, breakdown } from "@/lib/uom";

export default function OrderEditor({ products, customers, order }) {
  const t = useT();
  const router = useRouter();
  const [customerId, setCustomerId] = useState(order?.customerId || "");
  const [notes, setNotes] = useState(order?.notes || "");
  const [lines, setLines] = useState(order?.lines.map((l) => ({ productId: l.productId, uom: l.uom, qty: l.qty, discount: l.discount })) || []);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const matches = q ? products.filter((p) => (p.name + " " + p.code).toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  const uomOf = (l) => { const us = uomsFor(byId[l.productId]); return us.find((u) => u.name === l.uom) || us[0]; };
  const priced = lines.filter((l) => byId[l.productId]).map((l) => ({ ...l, price: uomOf(l).price}));
  const tot = totals(priced.map((l) => ({ ...l, qty: Number(l.qty) || 0 })));

  const add = (p) => { setLines((ls) => [...ls, { productId: p.id, uom: uomsFor(p).at(-1).name, qty: 1, discount: 0 }]); setQ(""); };
  // Base units already used by other lines of the same product.
  const usedElsewhere = (i, pid) => lines.reduce((a, l, j) => (j !== i && l.productId === pid ? a + (Number(l.qty) || 0) * uomOf(l).factor : a), 0);
  const set = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const remove = (i) => setLines((ls) => ls.filter((_, j) => j !== i));

  const save = (submit) => start(async () => {
    setError("");
    const r = await saveOrder({ id: order?.id, customerId, notes, lines, submit });
    if (r.error) setError(r.error);
    else router.push(`/orders/${r.id}`);
  });

  return (
    <div className="space-y-4">
      <div className="card grid md:grid-cols-2 gap-3">
        <div><label className="label">{t("Customer")}</label>
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
            <option value="">{t("Choose…")}</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <a href="/customers" className="text-xs text-blue-600">{t("+ Add a new customer")}</a>
        </div>
        <div><label className="label">{t("Notes")}</label><input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder={t("Delivery date, remarks…")} /></div>
      </div>

      <div className="card space-y-3">
        <div className="relative">
          <label className="label">{t("Add product – type to search and check availability")}</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder={t("Product name or code")} />
          {matches.length > 0 && (
            <div className="absolute z-10 mt-1 w-full bg-white border rounded-lg shadow">
              {matches.map((p) => {
                const avail = p.stock - p.reserved;
                return (
                  <button key={p.id} type="button" onClick={() => add(p)} disabled={avail <= 0}
                    className="w-full flex justify-between px-3 py-2 text-sm text-left hover:bg-slate-50 disabled:opacity-50">
                    <span>{p.code} · {p.name}</span>
                    <span className={avail <= 0 ? "text-red-600" : avail <= p.lowStock ? "text-amber-700" : "text-green-700"}>
                      {avail <= 0 ? "Out of stock" : `${breakdown(avail, p)} available`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>{t("Product")}</th><th>{t("UOM")}</th><th className="num">{t("Available")}</th><th className="num">{t("Qty")}</th><th className="num">{t("Price")}</th><th className="num">{t("Disc %")}</th><th className="num">{t("Amount")}</th><th></th></tr></thead>
          <tbody>
            {lines.map((l, i) => {
              const p = byId[l.productId];
              if (!p) return null;
              const u = uomOf(l);
              const avail = Math.floor(Math.max(0, p.stock - p.reserved - usedElsewhere(i, p.id)) / u.factor);
              const c = lineCalc({ qty: Number(l.qty) || 0, price: u.price, discount: Number(l.discount) || 0 });
              return (
                <tr key={i}>
                  <td>{p.name}</td>
                  <td><select value={u.name} onChange={(e) => set(i, "uom", e.target.value)} className="input w-32">
                    {uomsFor(p).map((x) => <option key={x.name} value={x.name}>{x.name}{x.factor > 1 ? ` (${x.factor})` : ""}</option>)}</select></td>
                  <td className={`num ${Number(l.qty) > avail ? "text-red-600 font-medium" : ""}`}>{avail}</td>
                  <td className="num"><input type="number" min="1" value={l.qty} onChange={(e) => set(i, "qty", e.target.value)} className="input w-20 text-right" /></td>
                  <td className="num">{money(u.price)}</td>
                  <td className="num"><input type="number" min="0" max="100" value={l.discount} onChange={(e) => set(i, "discount", e.target.value)} className="input w-16 text-right" /></td>
                  <td className="num">{money(c.amount)}</td>
                  <td><button type="button" onClick={() => remove(i)} className="text-red-600 text-xs">{t("Remove")}</button></td>
                </tr>
              );
            })}
            {!lines.length && <tr><td colSpan={8} className="text-slate-500">{t("No products yet.")}</td></tr>}
          </tbody>
        </table>
        </div>
        <div className="text-right text-sm space-y-1">
          <div className="text-lg">{t("Total:")} <b>{money(tot.total)}</b></div>
        </div>
      </div>

      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="flex gap-2">
        {order?.status === "SUBMITTED" ? (
          <button className="btn" disabled={pending} onClick={() => save(true)}>{t("Save changes")}</button>
        ) : (<>
          <button className="btn-light" disabled={pending} onClick={() => save(false)}>{t("Save draft")}</button>
          <button className="btn" disabled={pending} onClick={() => save(true)}>{t("Submit for approval")}</button>
        </>)}
      </div>
    </div>
  );
}
