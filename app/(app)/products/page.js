import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { rm } from "@/lib/money";
import { StockBadge } from "@/components/ui";
import { ProductForm, StockForm, ImportForm } from "./forms";

export default async function Products({ searchParams }) {
  const user = await requireUser();
  const admin = isAdmin(user);
  const { q = "", edit } = await searchParams;
  const products = await db.product.findMany({
    where: {
      ...(admin ? {} : { active: true }),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { code: "asc" },
  });
  const editing = admin && edit ? products.find((p) => p.id === Number(edit)) : null;

  return (
    <div className="space-y-6">
      <h1>Products & Stock</h1>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search by name or code…" className="input max-w-md" />
        <button className="btn">Search</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr><th>Code</th><th>Product</th><th>Availability</th><th className="num">Price</th><th>SST</th>
              {admin && <><th className="num">On hand</th><th className="num">Reserved</th><th className="num">Cost</th><th></th></>}</tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <td className="font-mono text-xs">{p.code}</td>
                <td>{p.name} <span className="text-slate-400">/ {p.unit}</span></td>
                <td><StockBadge p={p} /></td>
                <td className="num">{rm(p.price)}</td>
                <td>{p.taxRate}%</td>
                {admin && <>
                  <td className="num">{p.stock}</td>
                  <td className="num">{p.reserved}</td>
                  <td className="num">{rm(p.cost)}</td>
                  <td><Link className="text-blue-600 text-xs" href={`/products?edit=${p.id}${q ? `&q=${q}` : ""}`}>Edit</Link></td>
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
