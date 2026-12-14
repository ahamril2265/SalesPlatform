import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money } from "@/lib/money";
import { StockBadge } from "@/components/ui";
import { breakdown, uomsFor } from "@/lib/uom";
import { ProductForm, StockForm, ImportForm } from "./forms";

export default async function Products({ searchParams }) {
  const user = await requireUser();
  const admin = isAdmin(user);
  const { q = "", edit, cat = "", avail = "", sort = "code" } = await searchParams;
  const SORTS = {
    code: [{ code: "asc" }], name: [{ name: "asc" }],
    price_asc: [{ price: "asc" }], price_desc: [{ price: "desc" }], stock_desc: [{ stock: "desc" }],
  };
  const [all, cats] = await Promise.all([
    db.product.findMany({
      where: {
        ...(admin ? {} : { active: true }),
        ...(cat ? { category: cat } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }] } : {}),
      },
      include: { uoms: true },
      orderBy: [{ category: "asc" }, ...(SORTS[sort] || SORTS.code)],
    }),
    db.product.findMany({ where: { category: { not: null } }, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
  ]);
  const level = (p) => { const a = p.stock - p.reserved; return a <= 0 ? "out" : a <= p.lowStock ? "low" : "in"; };
  const products = avail ? all.filter((p) => level(p) === avail) : all;
  const editing = admin && edit ? all.find((p) => p.id === Number(edit)) : null;

  return (
    <div className="space-y-6">
      <h1>Products & Stock</h1>
      <form className="card grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
        <div className="col-span-2"><label className="label">Search</label><input name="q" defaultValue={q} placeholder="Name or code…" className="input" /></div>
        <div><label className="label">Category</label>
          <select name="cat" defaultValue={cat} className="input"><option value="">All</option>{cats.map((c) => <option key={c.category}>{c.category}</option>)}</select></div>
        <div><label className="label">Availability</label>
          <select name="avail" defaultValue={avail} className="input"><option value="">All</option><option value="in">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option></select></div>
        <div><label className="label">Sort by</label>
          <select name="sort" defaultValue={sort} className="input"><option value="code">Code</option><option value="name">Name</option><option value="price_asc">Price: low → high</option><option value="price_desc">Price: high → low</option><option value="stock_desc">Most stock</option></select></div>
        <div className="flex gap-2"><button className="btn">Apply</button><a href="/products" className="btn-light">Clear</a></div>
        <div className="col-span-2 md:col-span-6 text-xs text-slate-500">{products.length} product{products.length === 1 ? "" : "s"}</div>
      </form>

      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr><th>Code</th><th>Product</th><th>Availability</th><th>Prices</th>
              {admin && <><th className="num">On hand</th><th className="num">Reserved</th><th className="num">Cost</th><th></th></>}</tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <td className="font-mono text-xs">{p.code}</td>
                <td>{p.name}{p.category && <div className="text-xs text-slate-400">{p.category}</div>}</td>
                <td><StockBadge p={p} />{p.stock - p.reserved > 0 && p.uoms.length > 0 && <div className="text-xs text-slate-500 mt-1">{breakdown(p.stock - p.reserved, p)}</div>}</td>
                <td className="text-xs whitespace-nowrap">{uomsFor(p).map((u) => <div key={u.name}>{u.name}{u.factor > 1 ? ` (${u.factor})` : ""}: <b>{money(u.price)}</b></div>)}</td>
                {admin && <>
                  <td className="num">{p.stock}</td>
                  <td className="num">{p.reserved}</td>
                  <td className="num">{money(p.cost)}</td>
                  <td><Link className="text-blue-600 text-xs" href={`/products?edit=${p.id}&q=${encodeURIComponent(q)}&cat=${encodeURIComponent(cat)}&avail=${avail}&sort=${sort}`}>Edit</Link></td>
                </>}
              </tr>
            ))}
            {!products.length && <tr><td colSpan={9} className="text-slate-500">No products found.</td></tr>}
          </tbody>
        </table>
      </div>

      {admin && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="card">
            <h2>{editing ? `Edit ${editing.code}` : "Add product"}</h2>
            <ProductForm key={editing?.id || "new"} p={editing} />
          </div>
          <div className="space-y-6">
            {editing && <div className="card"><h2>Adjust stock – {editing.code}</h2><StockForm id={editing.id} /></div>}
            <div className="card"><h2>Import from CSV</h2><ImportForm /></div>
          </div>
        </div>
      )}
    </div>
  );
}
