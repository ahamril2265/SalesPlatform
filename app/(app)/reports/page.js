import { requireAdmin } from "@/lib/auth";
import { rm } from "@/lib/money";
import { range, buildReports } from "@/lib/reports";
import { Stat } from "@/components/ui";
import { PrintButton } from "../invoices/[id]/tools";

export default async function Reports({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const r = range(sp.from, sp.to);
  const d = await buildReports(r);
  const qs = `from=${r.fromStr}&to=${r.toStr}`;
  const Exp = ({ type }) => <a href={`/reports/export?type=${type}&${qs}`} className="text-xs text-blue-600 no-print">Download Excel (CSV)</a>;

  return (
    <div className="space-y-6">
      <h1>Reports</h1>
      <form className="flex gap-2 items-end no-print flex-wrap">
        <div><label className="label">From</label><input type="date" name="from" defaultValue={r.fromStr} className="input" /></div>
        <div><label className="label">To</label><input type="date" name="to" defaultValue={r.toStr} className="input" /></div>
        <button className="btn">Run</button>
        <PrintButton />
      </form>

      <div className="grid md:grid-cols-4 gap-4">
        <Stat label="Sales (before SST)" value={rm(d.sales.subtotal)} />
        <Stat label="SST collected" value={rm(d.sales.tax)} />
        <Stat label="Gross profit" value={rm(d.pnl.gross)} sub={d.pnl.revenue ? `${((d.pnl.gross / d.pnl.revenue) * 100).toFixed(1)}% margin` : ""} />
        <Stat label="Net profit" value={rm(d.pnl.net)} />
      </div>

      <div className="card">
        <div className="flex justify-between"><h2>Profit & loss</h2><Exp type="pnl" /></div>
        <table className="tbl max-w-lg"><tbody>
          <tr><td>Sales</td><td className="num">{rm(d.pnl.revenue)}</td></tr>
          <tr><td>Less: cost of goods sold</td><td className="num">({rm(d.pnl.cogs)})</td></tr>
          <tr className="font-semibold"><td>Gross profit</td><td className="num">{rm(d.pnl.gross)}</td></tr>
          {Object.entries(d.pnl.byCategory).map(([c, v]) => <tr key={c}><td className="pl-6">Less: {c}</td><td className="num">({rm(v)})</td></tr>)}
          <tr className="font-semibold"><td>Net profit</td><td className="num">{rm(d.pnl.net)}</td></tr>
        </tbody></table>
      </div>

      <div className="card">
        <div className="flex justify-between"><h2>SST summary (for SST-02)</h2><Exp type="sst" /></div>
        <table className="tbl max-w-lg">
          <thead><tr><th>Rate</th><th className="num">Taxable value</th><th className="num">SST</th></tr></thead>
          <tbody>{d.sst.map((s) => <tr key={s.rate}><td>{s.rate === 0 ? "Exempt / 0%" : `${s.rate}%`}</td><td className="num">{rm(s.taxable)}</td><td className="num">{rm(s.tax)}</td></tr>)}</tbody>
        </table>
        <p className="text-xs text-slate-500 mt-2">SST is filed every 2 months – set From/To to your taxable period.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex justify-between"><h2>By salesperson</h2><Exp type="salesperson" /></div>
          <table className="tbl"><thead><tr><th>Name</th><th className="num">Invoices</th><th className="num">Sales</th></tr></thead>
            <tbody>{d.bySales.map((s) => <tr key={s.name}><td>{s.name}</td><td className="num">{s.invoices}</td><td className="num">{rm(s.revenue)}</td></tr>)}</tbody></table>
        </div>
        <div className="card">
          <div className="flex justify-between"><h2>By product</h2><Exp type="product" /></div>
          <table className="tbl"><thead><tr><th>Product</th><th className="num">Qty</th><th className="num">Sales</th><th className="num">Margin</th></tr></thead>
            <tbody>{d.byProduct.map((p) => <tr key={p.code}><td>{p.name}</td><td className="num">{p.qty}</td><td className="num">{rm(p.revenue)}</td><td className="num">{rm(p.revenue - p.cost)}</td></tr>)}</tbody></table>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <div className="flex justify-between"><h2>Debtor ageing (today)</h2><Exp type="ageing" /></div>
        <table className="tbl">
          <thead><tr><th>Customer</th><th className="num">Not due</th><th className="num">1–30</th><th className="num">31–60</th><th className="num">61–90</th><th className="num">90+</th><th className="num">Total</th></tr></thead>
          <tbody>{d.ageing.map((a) => <tr key={a.name}><td>{a.name}</td>{["current", "d30", "d60", "d90", "d90p", "total"].map((k) => <td key={k} className={`num ${k === "d90p" && a[k] ? "text-red-600" : ""}`}>{a[k] ? rm(a[k]) : "—"}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
