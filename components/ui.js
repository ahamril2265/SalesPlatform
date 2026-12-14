const COLORS = {
  DRAFT: "bg-slate-100 text-slate-700",
  SUBMITTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-blue-100 text-blue-800",
  REJECTED: "bg-red-100 text-red-700",
  INVOICED: "bg-green-100 text-green-800",
  ISSUED: "bg-amber-100 text-amber-800",
  PAID: "bg-green-100 text-green-800",
  CANCELLED: "bg-red-100 text-red-700",
  PENDING: "bg-amber-100 text-amber-800",
  VERIFIED: "bg-green-100 text-green-800",
};

export const STATUS_LABEL = {
  DRAFT: "Draft", SUBMITTED: "Submitted", APPROVED: "Approved", REJECTED: "Rejected", INVOICED: "Invoiced",
  ISSUED: "Issued", PAID: "Paid", CANCELLED: "Cancelled", PENDING: "Pending verification", VERIFIED: "Verified",
};

const id = (s) => s;

export const Badge = ({ s, t = id, children }) => (
  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${COLORS[s] || "bg-slate-100"}`}>{children || t(STATUS_LABEL[s] || s)}</span>
);

export function StockBadge({ p, t = id }) {
  const avail = p.stock - p.reserved;
  if (avail <= 0) return <span className="inline-block rounded-full px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700">{t("Out of stock")}</span>;
  if (avail <= p.lowStock) return <span className="inline-block rounded-full px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-800">{t("Low")} · {avail} {p.unit}</span>;
  return <span className="inline-block rounded-full px-2 py-0.5 text-xs font-medium bg-green-100 text-green-800">{t("In stock")} · {avail} {p.unit}</span>;
}

export const Stat = ({ label, value, sub }) => (
  <div className="card">
    <div className="text-xs text-slate-500">{label}</div>
    <div className="text-2xl font-semibold mt-1 tabular-nums">{value}</div>
    {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
  </div>
);
