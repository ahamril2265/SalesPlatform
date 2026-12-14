// Stock lots (FIFO). Always call inside a transaction.

export async function receiveStock(tx, { productId, qty, unitCost, reason, ref, keepLatestCost = false }) {
  await tx.stockBatch.create({ data: { productId, qtyIn: qty, remaining: qty, unitCost, reason, ref } });
  await tx.product.update({ where: { id: productId }, data: { stock: { increment: qty }, ...(keepLatestCost ? {} : { cost: unitCost }) } });
  await tx.stockMove.create({ data: { productId, qty, reason, ref } });
}

// Takes qty base units out, oldest lots first. Returns the actual cost in cents.
export async function consumeStock(tx, { productId, qty, reason, ref, fallbackCost = 0 }) {
  let left = qty, cost = 0;
  const lots = await tx.stockBatch.findMany({ where: { productId, remaining: { gt: 0 } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  for (const lot of lots) {
    if (!left) break;
    const take = Math.min(left, lot.remaining);
    await tx.stockBatch.update({ where: { id: lot.id }, data: { remaining: { decrement: take } } });
    cost += take * lot.unitCost;
    left -= take;
  }
  cost += left * fallbackCost; // only if lots were out of step with stock
  await tx.product.update({ where: { id: productId }, data: { stock: { decrement: qty } } });
  await tx.stockMove.create({ data: { productId, qty: -qty, reason, ref } });
  return cost;
}
