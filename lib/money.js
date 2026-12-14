// All amounts are integer sen.
export const rm = (sen) =>
  "RM " + ((sen || 0) / 100).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const toSen = (v) => {
  const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

export const fromSen = (sen) => ((sen || 0) / 100).toFixed(2);

// One line: amount after discount, and SST on it.
export function lineCalc({ qty, price, discount = 0, taxRate = 0 }) {
  const gross = qty * price;
  const amount = Math.round(gross * (1 - discount / 100));
  const tax = Math.round((amount * taxRate) / 100);
  return { amount, tax };
}

export function totals(lines) {
  let subtotal = 0, tax = 0;
  for (const l of lines) {
    const c = lineCalc(l);
    subtotal += c.amount;
    tax += c.tax;
  }
  return { subtotal, tax, total: subtotal + tax };
}

export const TAX_RATES = [
  { rate: 0, label: "0% – Exempt / not taxable" },
  { rate: 5, label: "5% – Sales tax" },
  { rate: 10, label: "10% – Sales tax" },
  { rate: 6, label: "6% – Service tax" },
  { rate: 8, label: "8% – Service tax" },
];

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB") : "");
