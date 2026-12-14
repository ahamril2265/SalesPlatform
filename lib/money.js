// All amounts are stored as integer cents (B$1.00 = 100).
export const CURRENCY = "BND";

export const money = (cents) =>
  "B$ " + ((cents || 0) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const toSen = (v) => {
  const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

export const fromSen = (cents) => ((cents || 0) / 100).toFixed(2);

// One line: amount after discount. (No sales tax in Brunei; tax is always 0.)
export function lineCalc({ qty, price, discount = 0 }) {
  const amount = Math.round(qty * price * (1 - discount / 100));
  return { amount, tax: 0 };
}

export function totals(lines) {
  let subtotal = 0;
  for (const l of lines) subtotal += lineCalc(l).amount;
  return { subtotal, tax: 0, total: subtotal };
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB") : "");

export const COMPANY = {
  name: process.env.COMPANY_NAME || "Mustawa Sdn Bhd",
  detail:
    process.env.COMPANY_DETAIL ||
    "1618, Simpang 1618, Tanjong Nangka, Bandar Seri Begawan, Brunei Darussalam · Tel: +673 872 2033 / 31 · Email: haroonrasheed.msb@gmail.com",
};

export const custId = (id) => "C" + String(id).padStart(4, "0");

// Payment status shown on invoice lists and pages.
export function payStatus(inv, now = new Date()) {
  if (inv.status === "CANCELLED") return { label: "Cancelled", cls: "bg-slate-200 text-slate-600" };
  if (inv.status === "PAID" || inv.paid >= inv.total) return { label: "Paid", cls: "bg-green-100 text-green-800" };
  const overdue = new Date(inv.dueDate) < now;
  if (inv.paid > 0) return { label: overdue ? "Partially paid · Overdue" : "Partially paid", cls: overdue ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-800" };
  return overdue ? { label: "Overdue", cls: "bg-red-100 text-red-700" } : { label: "Unpaid", cls: "bg-amber-100 text-amber-800" };
}
