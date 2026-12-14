// Selling units for a product: its base unit first, then Outer / Carton etc.
export const uomsFor = (p) => [
  { name: p.unit, factor: 1, price: p.price },
  ...(p.uoms || []).slice().sort((a, b) => a.factor - b.factor),
];

// "3 Carton + 4 Unit" style breakdown of a base-unit quantity.
export function breakdown(qty, p) {
  if (qty <= 0) return `0 ${p.unit}`;
  const parts = [];
  let left = qty;
  for (const u of uomsFor(p).slice().reverse()) {
    const n = Math.floor(left / u.factor);
    if (n) { parts.push(`${n} ${u.name}`); left -= n * u.factor; }
  }
  return parts.join(" + ");
}
