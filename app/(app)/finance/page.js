import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { money, fmtDate, payStatus, custId } from "@/lib/money";
import { range } from "@/lib/reports";
import { buildFinance } from "@/lib/finance";
import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n-server";
import { Stat } from "@/components/ui";
import { PrintButton } from "../invoices/[id]/tools";
import { AdjustmentForm, DeleteAdjustment, LotCostForm } from "./forms";

export default async function Finance({ searchParams }) {
  const [, t, s] = await Promise.all([requireAdmin(), getT(), getSettings()]);
  const sp = await searchParams;
  const r = range(sp.from, sp.to);
  const [d, accounts] = await Promise.all([
    buildFinance(r),
    db.account.findMany({ where: { active: true, type: { in: ["INCOME", "EXPENSE"] } }, orderBy: { code: "asc" } }),
  ]);
  const qs = `from=${r.fromStr}&to=${r.toStr}`;
  const Row = ({ label, value, bold, indent, neg }) => (
    <tr className={bold ? "font-semibold" : ""}><td className={indent ? "pl-6" : ""}>{label}</td><td className="num">{neg ? `(${money(value)})` : money(value)}</td></tr>
  );

  return (
    <div className="space-y-6">
      <div className="print-only hidden print:block mb-2">
        <div className="text-xl font-bold">{s.companyName}</div>
        <div className="text-sm">{t("Financial Audit")} · {fmtDate(r.from)} – {fmtDate(r.to)} · {s.currencyCode}</div>
      </div>
      <h1 className="no-print">{t("Financial Audit")}</h1>
      <form className="card flex gap-3 items-end flex-wrap no-print">
        <div><label className="label">{t("From")}</label><input type="date" name="from" defaultValue={r.fromStr} className="input" /></div>
        <div><label className="label">{t("To")}</label><input type="date" name="to" defaultValue={r.toStr} className="input" /></div>
        <button className="btn">{t("Run")}</button>
        <div className="ml-auto flex gap-2">
          <a href={`/finance/export?${qs}`} className="btn-light">{t("Export Excel (.xlsx)")}</a>
          <PrintButton />
        </div>
      </form>

      <div className="grid md:grid-cols-4 gap-4">
        <Stat label={t("Sales")} value={money(d.pnl.revenue)} />
        <Stat label={t("Gross profit")} value={money(d.pnl.gross)} sub={d.pnl.revenue ? `${((d.pnl.gross / d.pnl.revenue) * 100).toFixed(1)}% ${t("margin")}` : ""} />
        <Stat label={t("Net profit")} value={money(d.pnl.net)} />
        <Stat label={t("Stock value (at cost)")} value={money(d.inventoryValue)} />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <h2>{t("Profit & loss")}</h2>
          <table className="tbl"><tbody>
            <Row label={t("Sales")} value={d.pnl.revenue} />
            <Row label={t("Less: cost of goods sold (actual stock cost)")} value={d.pnl.cogs} neg />
            <Row label={t("Gross profit")} value={d.pnl.gross} bold />
            {Object.entries(d.pnl.byCategory).map(([c, v]) => <Row key={c} label={`${t("Less")}: ${c}`} value={v} indent neg />)}
            {d.pnl.otherIncome !== 0 && <Row label={t("Add: other income (adjustments)")} value={d.pnl.otherIncome} indent />}
            {d.pnl.adjExpense !== 0 && <Row label={t("Less: expense adjustments")} value={d.pnl.adjExpense} indent neg />}
            <Row label={t("Net profit")} value={d.pnl.net} bold />
          </tbody></table>
        </div>
        <div className="card">
          <h2>{t("Money received by account")}</h2>
          <table className="tbl"><tbody>
            {d.receivedByAccount.map((a) => <tr key={a.account}><td>{a.account}</td><td className="num">{money(a.amount)}</td></tr>)}
            {!d.receivedByAccount.length && <tr><td className="text-slate-500">{t("None in this period.")}</td></tr>}
            <tr className="font-semibold"><td>{t("Total")}</td><td className="num">{money(d.receivedByAccount.reduce((a, x) => a + x.amount, 0))}</td></tr>
          </tbody></table>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <h2>{t("Adjustments")}</h2>
        <p className="text-xs text-slate-500 mb-3 no-print">{t("Use adjustments for corrections, write-offs and other income. Each one needs a reason and is recorded in the audit log.")}</p>
        <table className="tbl mb-4">
          <thead><tr><th>{t("Date")}</th><th>{t("Account")}</th><th>{t("Reason")}</th><th className="num">{t("Amount")}</th><th></th></tr></thead>
          <tbody>
            {d.adjustments.map((a) => (
              <tr key={a.id}><td>{fmtDate(a.date)}</td><td>{a.account.code} · {a.account.name}</td><td>{a.reason}</td><td className="num">{money(a.amount)}</td><td><DeleteAdjustment id={a.id} /></td></tr>
            ))}
            {!d.adjustments.length && <tr><td colSpan={5} className="text-slate-500">{t("None in this period.")}</td></tr>}
          </tbody>
        </table>
        <AdjustmentForm accounts={accounts} />
      </div>

      <div className="card overflow-x-auto">
        <h2>{t("Sales ledger")}</h2>
        <table className="tbl text-sm">
          <thead><tr><th>{t("Invoice")}</th><th>{t("Date")}</th><th>{t("Customer")}</th><th>{t("Salesperson")}</th><th>{t("Payment status")}</th><th className="num">{t("Total")}</th><th className="num">{t("Paid")}</th></tr></thead>
          <tbody>
            {d.invoices.map((i) => (
              <tr key={i.id}><td><Link href={`/invoices/${i.id}`} className="text-blue-600 font-mono text-xs">{i.number}</Link></td><td>{fmtDate(i.date)}</td>
                <td>{i.customer.name} <span className="text-xs text-slate-400">{custId(i.customerId)}</span></td><td>{i.order?.salesperson.name}</td>
                <td>{t(payStatus(i).label)}</td><td className="num">{money(i.total)}</td><td className="num">{money(i.paid)}</td></tr>
            ))}
            {!d.invoices.length && <tr><td colSpan={7} className="text-slate-500">{t("None in this period.")}</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <h2>{t("Stock valuation (today, oldest lots first)")}</h2>
        <p className="text-xs text-slate-500 mb-2 no-print">{t("You can correct the cost price of stock still on hand. Each change is recorded in the audit log.")}</p>
        <table className="tbl text-sm">
          <thead><tr><th>{t("Product")}</th><th>{t("Lot received")}</th><th className="num">{t("Qty left")}</th><th className="num">{t("Cost each")}</th><th className="num">{t("Value")}</th><th className="no-print">{t("Correct cost")}</th></tr></thead>
          <tbody>
            {d.inventory.map((i) => i.lots.map((b, k) => (
              <tr key={b.id}>
                <td>{k === 0 ? <><span className="font-mono text-xs">{i.code}</span> {i.name}</> : ""}</td>
                <td>{fmtDate(b.createdAt)} · {b.reason}</td>
                <td className="num">{b.remaining} {i.unit}</td><td className="num">{money(b.unitCost)}</td><td className="num">{money(b.remaining * b.unitCost)}</td>
                <td><LotCostForm lot={b} /></td>
              </tr>
            )))}
            <tr className="font-semibold"><td colSpan={4}>{t("Total stock value")}</td><td className="num">{money(d.inventoryValue)}</td><td></td></tr>
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <h2>{t("Debtor ageing (today)")}</h2>
        <table className="tbl">
          <thead><tr><th>{t("Customer")}</th><th className="num">{t("Not due")}</th><th className="num">1–30</th><th className="num">31–60</th><th className="num">61–90</th><th className="num">90+</th><th className="num">{t("Total")}</th></tr></thead>
          <tbody>{d.ageing.map((a) => <tr key={a.name}><td>{a.name}</td>{["current", "d30", "d60", "d90", "d90p", "total"].map((k) => <td key={k} className="num">{a[k] ? money(a[k]) : "—"}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
