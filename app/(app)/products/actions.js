"use server";
import Papa from "papaparse";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { toSen } from "@/lib/money";


function readProduct(f) {
  const p = {
    code: String(f.get("code") || "").trim(),
    name: String(f.get("name") || "").trim(),
    unit: String(f.get("unit") || "Unit").trim() || "Unit",
    category: String(f.get("category") || "").trim() || null,
    price: toSen(f.get("price")),
    cost: toSen(f.get("cost")),
    lowStock: Math.max(0, parseInt(f.get("lowStock") || "5", 10) || 0),
    active: f.get("active") !== "off",
  };
  if (!p.code || !p.name) throw new Error("Code and name are required");
  if (p.price < 0 || p.cost < 0) throw new Error("Prices cannot be negative");
  return p;
}

// Outer / Carton from form fields or CSV columns. Blank or 0 qty removes that unit.
function readUoms(get) {
  const list = [];
  for (const [name, key] of [["Outer", "outer"], ["Carton", "carton"]]) {
    const factor = parseInt(get(`${key}_qty`) || "0", 10) || 0;
    if (factor > 1) {
      const price = toSen(get(`${key}_price`));
      if (price <= 0) throw new Error(`${name} price is required when ${name} qty is set`);
      list.push({ name, factor, price });
    }
  }
  return list;
}

async function setUoms(tx, productId, list) {
  await tx.productUom.deleteMany({ where: { productId, name: { notIn: list.map((u) => u.name) } } });
  for (const u of list)
    await tx.productUom.upsert({
      where: { productId_name: { productId, name: u.name } },
      create: { productId, ...u },
      update: { factor: u.factor, price: u.price },
    });
}

export async function saveProduct(_prev, f) {
  try {
    const admin = await requireAdmin();
    const id = Number(f.get("id") || 0);
    const data = readProduct(f);
    const uoms = readUoms((k) => f.get(k));
    await db.$transaction(async (tx) => {
      if (id) {
        await tx.product.update({ where: { id }, data });
        await setUoms(tx, id, uoms);
        await log(admin, "update", "product", id, { ...data, uoms }, tx);
      } else {
        const opening = Math.max(0, parseInt(f.get("stock") || "0", 10) || 0);
        const p = await tx.product.create({ data: { ...data, stock: opening } });
        await setUoms(tx, p.id, uoms);
        if (opening) await tx.stockMove.create({ data: { productId: p.id, qty: opening, reason: "Opening stock" } });
        await log(admin, "create", "product", p.id, { ...data, uoms }, tx);
      }
    });
    revalidatePath("/products");
    return { ok: true };
  } catch (e) {
    return { error: e.code === "P2002" ? "That product code already exists" : e.message };
  }
}

export async function adjustStock(_prev, f) {
  try {
    const admin = await requireAdmin();
    const id = Number(f.get("id"));
    const qty = parseInt(f.get("qty"), 10);
    const reason = String(f.get("reason") || "").trim();
    if (!qty) throw new Error("Enter a quantity (negative to remove)");
    if (!reason) throw new Error("A reason is required");
    await db.$transaction(async (tx) => {
      const p = await tx.product.findUniqueOrThrow({ where: { id } });
      if (p.stock + qty < p.reserved) throw new Error(`Cannot go below ${p.reserved} reserved for approved orders`);
      await tx.product.update({ where: { id }, data: { stock: { increment: qty } } });
      await tx.stockMove.create({ data: { productId: id, qty, reason } });
      await log(admin, "stock_adjust", "product", id, { qty, reason }, tx);
    });
    revalidatePath("/products");
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

// CSV columns: code,name,category,unit,price,cost,stock,outer_qty,outer_price,carton_qty,carton_price
export async function importProducts(_prev, f) {
  try {
    const admin = await requireAdmin();
    const file = f.get("file");
    if (!file || !file.size) throw new Error("Choose a CSV file");
    const { data } = Papa.parse(await file.text(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
    let created = 0, updated = 0;
    const errors = [];
    for (const [i, r] of data.entries()) {
      const code = String(r.code || "").trim();
      const name = String(r.name || "").trim();
      if (!code || !name) { errors.push(`Row ${i + 2}: missing code or name`); continue; }
      const fields = { name, category: r.category || null, unit: r.unit || "Unit", price: toSen(r.price), cost: toSen(r.cost) };
      let uoms;
      try { uoms = readUoms((k) => r[k]); } catch (e) { errors.push(`Row ${i + 2}: ${e.message}`); continue; }
      const stock = parseInt(r.stock || "", 10);
      await db.$transaction(async (tx) => {
        const existing = await tx.product.findUnique({ where: { code } });
        if (existing) {
          await tx.product.update({ where: { code }, data: fields });
          await setUoms(tx, existing.id, uoms);
          updated++;
        } else {
          const p = await tx.product.create({ data: { code, ...fields, stock: stock > 0 ? stock : 0 } });
          await setUoms(tx, p.id, uoms);
          if (stock > 0) await tx.stockMove.create({ data: { productId: p.id, qty: stock, reason: "Import opening stock" } });
          created++;
        }
      });
    }
    await log(admin, "import", "product", null, { created, updated, errors: errors.length });
    revalidatePath("/products");
    return { ok: true, message: `${created} added, ${updated} updated.`, errors };
  } catch (e) {
    return { error: e.message };
  }
}
