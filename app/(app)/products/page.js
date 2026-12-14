import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { money, fmtDate } from "@/lib/money";
import { getT } from "@/lib/i18n-server";
import { StockBadge } from "@/components/ui";
import { breakdown, uomsFor } from "@/lib/uom";
import { ProductForm, StockForm, ImportForm } from "./forms";

const SORTS = {
  code: [{ code: "asc" }], name: [{ name: "asc" }],
  price_asc: [{ price: "asc" }], price_desc: [{ price: "desc" }], stock_desc: [{ stock: "desc" }],
};

export default async function Products({ searchParams }) {
  const [user, t] = await Promise.all([requireUser(), getT()]);
  const admin = isAdmin(user);
  const { q = "", edit, cat = "", avail = "", sort = "code" } = await searchParams;
  const [all, cats, lots] = await Promise.all([
    db.product.findMany({
      where: {
        ...(admin ? {} : { active: true }),
        ...(cat ? { category: cat } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }] } : {}),
      },
      include: { uoms: { orderBy: { factor: "asc" } } },
      orderBy: [{ category: "asc" }, ...(SORTS[sort] || SORTS.code)],
    }),
    db.product.findMany({ where: { category: { not: null } }, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
    admin && edit ? db.stockBatch.findMany({ where: { productId: Number(edit) }, orderBy: { createdAt: "desc" }, take: 20 }) : [],
  ]);
  const level = (p) => { const a = p.stock - p.reserved; return a <= 0 ? "out" : a <= p.lowStock ? "low" : "in"; };
  const products = avail ? all.filter((p) => level(p) === avail) : all;
  const editing = admin && edit ? all.find((p) => p.id === Number(edit)) : null;
  const qs = `q=${encodeURIComponent(q)}&cat=${encodeURIComponent(cat)}&avail=${avail}&sort=${sort}`;

  return (
    <div className="space-y-6">
      <h1>{t("Products & Stock")}</h1>
      <form className="card grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
        <div className="col-span-2"><label className="label">{t("Search")}</label><input name="q" defaultValue={q} placeholder={t("Name or code…")} className="input" /></div>
        <div><label className="label">{t("Category")}</label>
          <select name="cat" defaultValue={cat} className="input"><option value="">{t("All")}</option>{cats.map((c) => <option key={c.category}>{c.category}</option>)}</select></div>
        <div><label className="label">{t("Availability")}</label>
          <select name="avail" defaultValue={avail} className="input"><option value="">{t("All")}</option><option value="in">{t("In stock")}</option><option value="low">{t("Low stock")}</option><option value="out">{t("Out of stock")}</option></select></div>
        <div><label className="label">{t("Sort by")}</label>
          <select name="sort" defaultValue={sort} className="input">
            <option value="code">{t("Code")}</option><option value="name">{t("Name")}</option>
            <option value="price_asc">{t("Price: low → high")}</option><option value="price_desc">{t("Price: high → low")}</option><option value="stock_desc">{t("Most stock")}</option>
          </select></div>
        <div className="flex gap-2"><button className="btn">{t("Apply")}</button><a href="/products" className="btn-light">{t("Clear")}</a></div>
        <div className="col-span-2 md:col-span-6 text-xs text-slate-500">{products.length} {t("products")}</div>
      </form>

      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr><th>{t("Code")}</th><th>{t("Product")}</th><th>{t("Availability")}</th><th>{t("Prices")}</th>
              {admin && <><th className="num">{t("On hand")}</th><th className="num">{t("Reserved")}</th><th className="num">{t("Latest cost")}</th><th></th></>}</tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                <td className="font-mono text-xs">{p.code}</td>
                <td>{p.name}{p.category && <div className="text-xs text-slate-400">{p.category}</div>}</td>
                <td><StockBadge p={p} t={t} />{p.stock - p.reserved > 0 && p.uoms.length > 0 && <div className="text-xs text-slate-500 mt-1">{breakdown(p.stock - p.reserved, p)}</div>}</td>
                <td className="text-xs whitespace-nowrap">{uomsFor(p).map((u) => <div key={u.name}>{u.name}{u.factor > 1 ? ` (${u.factor})` : ""}: <b>{money(u.price)}</b></div>)}</td>
                {admin && <>
                  <td className="num">{p.stock}</td>
                  <td className="num">{p.reserved}</td>
                  <td className="num">{money(p.cost)}</td>
                  <td><Link className="text-blue-600 text-xs" href={`/products?edit=${p.id}&${qs}#edit`}>{t("Edit")}</Link></td>
                </>}
              </tr>
            ))}
            {!products.length && <tr><td colSpan={9} className="text-slate-500">{t("No products found.")}</td></tr>}
          </tbody>
        </table>
      </div>

      {admin && (
        <div id="edit" className="grid md:grid-cols-2 gap-6 scroll-mt-4">
          <div className="card">
            <div className="flex justify-between items-baseline"><h2>{editing ? `${t("Edit")} ${editing.code}` : t("Add product")}</h2>
              {editing && <Link href={`/products?${qs}`} className="text-xs text-blue-600">+ {t("Add product")}</Link>}</div>
            <ProductForm key={editing?.id || "new"} p={editing} />
          </div>
          <div className="space-y-6">
            {editing && <div className="card"><h2>{t("Stock in / out")} – {editing.code}</h2><StockForm key={editing.id} p={editing} /></div>}
            {editing && (
              <div className="card overflow-x-auto">
                <h2>{t("Stock lots (cost prices)")}</h2>
                <p className="text-xs text-slate-500 mb-2">{t("Sales use the oldest stock first, so each sale is costed at what that stock actually cost.")}</p>
                <table className="tbl text-xs">
                  <thead><tr><th>{t("Date")}</th><th>{t("Reason")}</th><th className="num">{t("Received")}</th><th className="num">{t("Left")}</th><th className="num">{t("Cost per")} {editing.unit}</th></tr></thead>
                  <tbody>
                    {lots.map((b) => (
                      <tr key={b.id} className={b.remaining ? "" : "text-slate-400"}>
                        <td>{fmtDate(b.createdAt)}</td><td>{b.reason}{b.ref && ` · ${b.ref}`}</td>
                        <td className="num">{b.qtyIn}</td><td className="num">{b.remaining}</td><td className="num">{money(b.unitCost)}</td>
                      </tr>
                    ))}
                    {!lots.length && <tr><td colSpan={5} className="text-slate-500">{t("No stock received yet.")}</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
            <div className="card"><h2>{t("Import from CSV")}</h2><ImportForm /></div>
          </div>
        </div>
      )}
    </div>
  );
}
