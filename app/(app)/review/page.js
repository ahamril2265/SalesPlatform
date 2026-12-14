import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { money, fmtDate } from "@/lib/money";
import { Badge } from "@/components/ui";

export default async function Review() {
  await requireAdmin();
  const orders = await db.order.findMany({
    where: { status: { in: ["SUBMITTED", "APPROVED"] } },
    include: { customer: true, salesperson: true, lines: { include: { product: true } } },
    orderBy: { updatedAt: "asc" },
  });
  return (
    <div className="space-y-4">
      <h1>Order review</h1>
      <p className="text-sm text-slate-500">Submitted orders wait for approval. Approved orders hold stock until you create the invoice.</p>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Salesperson</th><th>Status</th><th>Stock</th><th className="num">Total</th></tr></thead>
          <tbody>
            {orders.map((o) => {
              const short = o.status === "SUBMITTED" && o.lines.some((l) => l.qty * l.factor > l.product.stock - l.product.reserved);
              return (
                <tr key={o.id}>
                  <td><Link href={`/orders/${o.id}`} className="text-blue-600 font-mono text-xs">{o.number}</Link></td>
                  <td>{fmtDate(o.updatedAt)}</td><td>{o.customer.name}</td><td>{o.salesperson.name}</td>
                  <td><Badge s={o.status} /></td>
                  <td>{short ? <span className="text-red-600 text-xs">Short</span> : <span className="text-green-700 text-xs">OK</span>}</td>
                  <td className="num">{money(o.total)}</td>
                </tr>
              );
            })}
            {!orders.length && <tr><td colSpan={7} className="text-slate-500">Nothing waiting. 🎉</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
