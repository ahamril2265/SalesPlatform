"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOrder } from "./actions";
import { rm, lineCalc, totals } from "@/lib/money";

export default function OrderEditor({ products, customers, order }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(order?.customerId || "");
  const [notes, setNotes] = useState(order?.notes || "");
  const [lines, setLines] = useState(order?.lines.map((l) => ({ productId: l.productId, qty: l.qty, discount: l.discount })) || []);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const matches = q ? products.filter((p) => (p.name + " " + p.code).toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  const priced = lines.filter((l) => byId[l.productId]).map((l) => ({ ...l, price: byId[l.productId].price, taxRate: byId[l.productId].taxRate }));
  const t = totals(priced.map((l) => ({ ...l, qty: Number(l.qty) || 0 })));

  const add = (p) => { setLines((ls) => ls.some((l) => l.productId === p.id) ? ls : [...ls, { productId: p.id, qty: 1, discount: 0 }]); setQ(""); };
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
        <div><label className="label">Customer</label>
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input">
            <option value="">Choose…</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <a href="/customers" className="text-xs text-blue-600">+ Add a new customer</a>
        </div>
        <div><label className="label">Notes</label><input value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Delivery date, remarks…" /></div>
      </div>

      <div className="card space-y-3">
        <div className="relative">
          <label className="label">Add product – type to search and check availability</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Product name or code" />
          {matches.length > 0 && (
            <div className="absolute z-10 mt-1 w-full bg-white border rounded-lg shadow">
              {matches.map((p) => {
                const avail = p.stock - p.reserved;
                return (
                  <button key={p.id} type="button" onClick={() => add(p)} disabled={avail <= 0}
                    className="w-full flex justify-between px-3 py-2 text-sm text-left hover:bg-slate-50 disabled:opacity-50">
                    <span>{p.code} · {p.name}</span>
                    <span className={avail <= 0 ? "text-red-600" : avail <= p.lowStock ? "text-amber-700" : "text-green-700"}>
                      {avail <= 0 ? "Out of stock" : `${avail} ${p.unit} available`} · {rm(p.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Product</th><th className="num">Available</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Disc %</th><th className="num">SST</th><th className="num">Amount</th><th></th></tr></thead>
          <tbody>
            {lines.map((l, i) => {
              const p = byId[l.productId];
              if (!p) return null;
              const avail = p.stock - p.reserved;
              const c = lineCalc({ qty: Number(l.qty) || 0, price: p.price, discount: Number(l.discount) || 0, taxRate: p.taxRate });
              return (
                <tr key={l.productId}>
                  <td>{p.name}</td>
                  <td className={`num ${Number(l.qty) > avail ? "text-red-600 font-medium" : ""}`}>{avail}</td>
                  <td className="num"><input type="number" min="1" value={l.qty} onChange={(e) => set(i, "qty", e.target.value)} className="input w-20 text-right" /></td>
                  <td className="num">{rm(p.price)}</td>
                  <td className="num"><input type="number" min="0" max="100" value={l.discount} onChange={(e) => set(i, "discount", e.target.value)} className="input w-16 text-right" /></td>
                  <td className="num">{rm(c.tax)}</td>
                  <td className="num">{rm(c.amount)}</td>
                  <td><button type="button" onClick={() => remove(i)} className="text-red-600 text-xs">Remove</button></td>
                </tr>
              );
            })}
            {!lines.length && <tr><td colSpan={8} className="text-slate-500">No products yet.</td></tr>}
          </tbody>
        </table>
        </div>
        <div className="text-right text-sm space-y-1">
          <div>Subtotal: <b>{rm(t.subtotal)}</b></div><div>SST: <b>{rm(t.tax)}</b></div><div className="text-lg">Total: <b>{rm(t.total)}</b></div>
        </div>
      </div>

      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="flex gap-2">
        <button className="btn-light" disabled={pending} onClick={() => save(false)}>Save draft</button>
        <button className="btn" disabled={pending} onClick={() => save(true)}>Submit for approval</button>
      </div>
    </div>
  );
}
