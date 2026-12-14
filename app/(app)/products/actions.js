"use server";
import Papa from "papaparse";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { toSen } from "@/lib/money";
import { receiveStock, consumeStock } from "@/lib/stock";

function readProduct(f) {
  const p = {
    code: String(f.get("code") || "").trim(),
    name: String(f.get("name") || "").trim(),
    unit: String(f.get("unit") || "Unit").trim() || "Unit",
    category: String(f.get("category") || "").trim() || null,
    price: toSen(f.get("price")),
    lowStock: Math.max(0, parseInt(f.get("lowStock") || "5", 10) || 0),
    active: f.get("active") !== "off",
  };
  if (!p.code || !p.name) throw new Error("Code and name are required");
  if (p.price < 0) throw new Error("Prices cannot be negative");
  return p;
}

// Extra units of measure: [{ name, factor, price }]. Names must be unique and
// different from the base unit; factor is how many base units are inside.
function cleanUoms(list, baseUnit) {
  const out = [];
  const seen = new Set([baseUnit.toLowerCase()]);
  for (const u of list || []) {
    const name = String(u.name || "").trim();
    if (!name) continue;
    const factor = parseInt(u.factor, 10);
    const price = typeof u.price === "number" ? u.price : toSen(u.price);
    if (!(factor > 1)) throw new Error(`"${name}" must contain more than 1 ${baseUnit}`);
    if (!(price > 0)) throw new Error(`Enter a price for "${name}"`);
    if (seen.has(name.toLowerCase())) throw new Error(`Unit name "${name}" is used twice`);
    seen.add(name.toLowerCase());
    out.push({ name, factor, price });
  }
  return out.sort((a, b) => a.factor - b.factor);
}

// CSV: either a "uoms" column like "Outer:10:60.62|Carton:50:290.62",
// or the older outer_qty / outer_price / carton_qty / carton_price columns.
function csvUoms(r) {
  if (r.uoms) return String(r.uoms).split("|").map((s) => { const [name, factor, price] = s.split(":"); return { name, factor, price }; });
  return [["Outer", "outer"], ["Carton", "carton"]]
    .filter(([, k]) => parseInt(r[`${k}_qty`] || "0", 10) > 1)
    .map(([name, k]) => ({ name, factor: r[`${k}_qty`], price: r[`${k}_price`] }));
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
    const uoms = cleanUoms(JSON.parse(String(f.get("uoms") || "[]")), data.unit);
    await db.$transaction(async (tx) => {
      if (id) {
        await tx.product.update({ where: { id }, data });
        await setUoms(tx, id, uoms);
        await log(admin, "update", "product", id, { ...data, uoms }, tx);
      } else {
        const opening = Math.max(0, parseInt(f.get("stock") || "0", 10) || 0);
        const cost = toSen(f.get("cost"));
        const p = await tx.product.create({ data: { ...data, cost } });
        await setUoms(tx, p.id, uoms);
        if (opening) await receiveStock(tx, { productId: p.id, qty: opening, unitCost: cost, reason: "Opening stock" });
        await log(admin, "create", "product", p.id, { ...data, cost, opening, uoms }, tx);
      }
    }, { timeout: 15000 });
    revalidatePath("/products");
    return { ok: true };
  } catch (e) {
    return { error: e.code === "P2002" ? "That product code already exists" : e.message };
  }
}

// Stock in (with the cost price of this delivery) or stock out (write-off).
export async function adjustStock(_prev, f) {
  try {
    const admin = await requireAdmin();
    const id = Number(f.get("id"));
    const direction = f.get("direction") === "out" ? "out" : "in";
    const units = parseInt(f.get("qty"), 10);
    const factor = Math.max(1, parseInt(f.get("factor") || "1", 10) || 1);
    const reason = String(f.get("reason") || "").trim() || (direction === "in" ? "Stock received" : "");
    const ref = String(f.get("ref") || "").trim() || null;
    if (!(units > 0)) throw new Error("Enter a quantity");
    if (!reason) throw new Error("A reason is required");
    const qty = units * factor; // base units
    await db.$transaction(async (tx) => {
      const p = await tx.product.findUniqueOrThrow({ where: { id } });
      if (direction === "in") {
        // Cost entered is per selected unit; store per base unit.
        const costPerUnit = toSen(f.get("cost"));
        if (!(costPerUnit > 0)) throw new Error("Enter the cost price of this stock");
        const unitCost = Math.round(costPerUnit / factor);
        await receiveStock(tx, { productId: id, qty, unitCost, reason, ref });
        await log(admin, "stock_in", "product", p.code, { qty, unitCost, reason, ref }, tx);
      } else {
        if (p.stock - qty < p.reserved) throw new Error(`Cannot go below ${p.reserved} ${p.unit} reserved for approved orders`);
        const cost = await consumeStock(tx, { productId: id, qty, reason, ref, fallbackCost: p.cost });
        await log(admin, "stock_out", "product", p.code, { qty, cost, reason, ref }, tx);
      }
    }, { timeout: 15000 });
    revalidatePath("/products");
    return { ok: true, message: direction === "in" ? "Stock received." : "Stock removed." };
  } catch (e) {
    return { error: e.message };
  }
}

// CSV columns: code,name,category,unit,price,cost,stock + uoms (or outer_/carton_ columns)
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
      const unit = String(r.unit || "Unit").trim();
      const fields = { name, category: r.category || null, unit, price: toSen(r.price) };
      let uoms;
      try { uoms = cleanUoms(csvUoms(r), unit); } catch (e) { errors.push(`Row ${i + 2}: ${e.message}`); continue; }
      const stock = parseInt(r.stock || "", 10);
      const cost = toSen(r.cost);
      await db.$transaction(async (tx) => {
        const existing = await tx.product.findUnique({ where: { code } });
        if (existing) {
          await tx.product.update({ where: { code }, data: fields });
          await setUoms(tx, existing.id, uoms);
          updated++;
        } else {
          const p = await tx.product.create({ data: { code, ...fields, cost } });
          await setUoms(tx, p.id, uoms);
          if (stock > 0) await receiveStock(tx, { productId: p.id, qty: stock, unitCost: cost, reason: "Import opening stock" });
          created++;
        }
      }, { timeout: 15000 });
    }
    await log(admin, "import", "product", null, { created, updated, errors: errors.length });
    revalidatePath("/products");
    return { ok: true, message: `${created} added, ${updated} updated.`, errors };
  } catch (e) {
    return { error: e.message };
  }
}
