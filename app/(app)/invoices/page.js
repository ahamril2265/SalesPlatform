import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { rm, fmtDate } from "@/lib/money";
import { Badge } from "@/components/ui";

export default async function Invoices({ searchParams }) {
  await requireAdmin();
  const { status } = await searchParams;
  const invoices = await db.invoice.findMany({ where: status ? { status } : {}, include: { customer: true }, orderBy: { id: "desc" }, take: 300 });
  const now = new Date();
  return (
    <div className="space-y-4">
      <h1>Invoices</h1>
      <div className="flex gap-2 text-sm">
        {["", "ISSUED", "PAID", "CANCELLED"].map((s) => (
          <Link key={s} href={s ? `/invoices?status=${s}` : "/invoices"} className={`px-3 py-1 rounded-full border ${status === s || (!status && !s) ? "bg-slate-900 text-white" : "bg-white"}`}>{s ? (s === "ISSUED" ? "Unpaid" : s) : "All"}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Invoice</th><th>Date</th><th>Due</th><th>Customer</th><th>Status</th><th className="num">Total</th><th className="num">Balance</th></tr></thead>
          <tbody>
            {invoices.map((i) => (
              <tr key={i.id}>
                <td><Link href={`/invoices/${i.id}`} className="text-blue-600 font-mono text-xs">{i.number}</Link></td>
                <td>{fmtDate(i.date)}</td>
                <td className={i.status === "ISSUED" && i.dueDate < now ? "text-red-600" : ""}>{fmtDate(i.dueDate)}</td>
                <td>{i.customer.name}</td><td><Badge s={i.status} /></td>
                <td className="num">{rm(i.total)}</td><td className="num">{i.status === "ISSUED" ? rm(i.total - i.paid) : "—"}</td>
              </tr>
            ))}
            {!invoices.length && <tr><td colSpan={7} className="text-slate-500">No invoices.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
