import { getT } from "@/lib/i18n-server";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/money";
import { range, buildReports } from "@/lib/reports";
import { Stat } from "@/components/ui";
import { PrintButton } from "../invoices/[id]/tools";

export default async function Reports({ searchParams }) {
  const t = await getT();
  await requireAdmin();
  const sp = await searchParams;
  const r = range(sp.from, sp.to);
  const d = await buildReports(r);
  const qs = `from=${r.fromStr}&to=${r.toStr}`;
  const Exp = ({ type }) => <a href={`/reports/export?type=${type}&${qs}`} className="text-xs text-blue-600 no-print">{t("Download Excel (CSV)")}</a>;

  return (
    <div className="space-y-6">
      <h1>{t("Reports")}</h1>
      <form className="flex gap-2 items-end no-print flex-wrap">
        <div><label className="label">{t("From")}</label><input type="date" name="from" defaultValue={r.fromStr} className="input" /></div>
        <div><label className="label">{t("To")}</label><input type="date" name="to" defaultValue={r.toStr} className="input" /></div>
        <button className="btn">{t("Run")}</button>
        <PrintButton />
      </form>

      <div className="grid md:grid-cols-4 gap-4">
        <Stat label={t("Sales")} value={money(d.sales.subtotal)} />
        <Stat label={t("Cost of goods sold")} value={money(d.pnl.cogs)} />
        <Stat label={t("Gross profit")} value={money(d.pnl.gross)} sub={d.pnl.revenue ? `${((d.pnl.gross / d.pnl.revenue) * 100).toFixed(1)}% margin` : ""} />
        <Stat label={t("Net profit")} value={money(d.pnl.net)} />
      </div>

      <div className="card">
        <div className="flex justify-between"><h2>{t("Profit & loss")}</h2><Exp type="pnl" /></div>
        <table className="tbl max-w-lg"><tbody>
          <tr><td>{t("Sales")}</td><td className="num">{money(d.pnl.revenue)}</td></tr>
          <tr><td>{t("Less: cost of goods sold")}</td><td className="num">({money(d.pnl.cogs)})</td></tr>
          <tr className="font-semibold"><td>{t("Gross profit")}</td><td className="num">{money(d.pnl.gross)}</td></tr>
          {Object.entries(d.pnl.byCategory).map(([c, v]) => <tr key={c}><td className="pl-6">Less: {c}</td><td className="num">({money(v)})</td></tr>)}
          <tr className="font-semibold"><td>{t("Net profit")}</td><td className="num">{money(d.pnl.net)}</td></tr>
        </tbody></table>
      </div>


      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex justify-between"><h2>{t("By salesperson")}</h2><Exp type="salesperson" /></div>
          <table className="tbl"><thead><tr><th>{t("Name")}</th><th className="num">{t("Invoices")}</th><th className="num">{t("Sales")}</th></tr></thead>
            <tbody>{d.bySales.map((s) => <tr key={s.name}><td>{s.name}</td><td className="num">{s.invoices}</td><td className="num">{money(s.revenue)}</td></tr>)}</tbody></table>
        </div>
        <div className="card">
          <div className="flex justify-between"><h2>{t("By product")}</h2><Exp type="product" /></div>
          <table className="tbl"><thead><tr><th>{t("Product")}</th><th className="num">{t("Qty")}</th><th className="num">{t("Sales")}</th><th className="num">{t("Margin")}</th></tr></thead>
            <tbody>{d.byProduct.map((p) => <tr key={p.code}><td>{p.name}</td><td className="num">{p.qty} {p.unit}</td><td className="num">{money(p.revenue)}</td><td className="num">{money(p.revenue - p.cost)}</td></tr>)}</tbody></table>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <div className="flex justify-between"><h2>{t("Debtor ageing (today)")}</h2><Exp type="ageing" /></div>
        <table className="tbl">
          <thead><tr><th>{t("Customer")}</th><th className="num">{t("Not due")}</th><th className="num">1–30</th><th className="num">31–60</th><th className="num">61–90</th><th className="num">90+</th><th className="num">{t("Total")}</th></tr></thead>
          <tbody>{d.ageing.map((a) => <tr key={a.name}><td>{a.name}</td>{["current", "d30", "d60", "d90", "d90p", "total"].map((k) => <td key={k} className={`num ${k === "d90p" && a[k] ? "text-red-600" : ""}`}>{a[k] ? money(a[k]) : "—"}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
