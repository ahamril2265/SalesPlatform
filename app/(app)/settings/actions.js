"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { DEFAULTS } from "@/lib/settings";

const TYPES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

export async function saveSettings(_prev, f) {
  try {
    const admin = await requireAdmin();
    const changes = {};
    for (const key of Object.keys(DEFAULTS)) {
      if (!f.has(key)) continue;
      const value = String(f.get(key) ?? "").trim();
      if (["defaultTermsDays", "maxSalesDiscount", "defaultLowStock"].includes(key) && !/^\d+$/.test(value)) throw new Error(`${key} must be a whole number`);
      if (key === "maxSalesDiscount" && Number(value) > 100) throw new Error("Discount limit cannot be over 100%");
      if (["companyName", "currencyCode", "currencySymbol"].includes(key) && !value) throw new Error("Company name and currency cannot be empty");
      changes[key] = value;
    }
    await db.$transaction(Object.entries(changes).map(([key, value]) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } })));
    await log(admin, "update", "settings", null, changes);
    revalidateTag("settings");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

export async function saveAccount(_prev, f) {
  try {
    const admin = await requireAdmin();
    const id = Number(f.get("id") || 0);
    const data = {
      code: String(f.get("code") || "").trim(),
      name: String(f.get("name") || "").trim(),
      type: TYPES.includes(f.get("type")) ? f.get("type") : "ASSET",
      isPayment: f.get("isPayment") === "on",
      active: f.get("active") !== "off",
    };
    if (!data.code || !data.name) throw new Error("Code and name are required");
    if (data.isPayment && data.type !== "ASSET") throw new Error("Only asset accounts (cash, bank) can receive payments");
    if (id) await db.account.update({ where: { id }, data });
    else await db.account.create({ data });
    await log(admin, id ? "update" : "create", "account", data.code, data);
    revalidateTag("accounts");
    revalidatePath("/settings");
    return { ok: true };
  } catch (e) {
    return { error: e.code === "P2002" ? "That account code already exists" : e.message };
  }
}
