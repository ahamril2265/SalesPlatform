// Gap-free running numbers: SO-2026-00001, INV-2026-00001, CN-2026-00001.
// Must be called inside a transaction so a failed save does not burn a number.
export async function nextNumber(tx, prefix) {
  const year = new Date().getFullYear();
  const key = `${prefix}-${year}`;
  const c = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${key}-${String(c.value).padStart(5, "0")}`;
}
