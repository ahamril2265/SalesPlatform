"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { toSen } from "@/lib/money";

// Every change here is written to the audit log with the reason given.
export async function addAdjustment(_prev, f) {
  try {
    const admin = await requireAdmin();
    const accountId = Number(f.get("accountId"));
    const amount = toSen(f.get("amount"));
    const reason = String(f.get("reason") || "").trim();
    const date = f.get("date") ? new Date(f.get("date")) : new Date();
    if (!accountId) throw new Error("Choose an account");
    if (!amount) throw new Error("Enter an amount (negative to reduce)");
    if (reason.length < 5) throw new Error("Explain the reason for this adjustment");
    const a = await db.adjustment.create({ data: { accountId, amount, reason, date, createdById: admin.id }, include: { account: true } });
    await log(admin, "create", "adjustment", a.id, { account: a.account.name, amount, reason, date });
    revalidatePath("/finance");
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

export async function deleteAdjustment(id) {
  const admin = await requireAdmin();
  const a = await db.adjustment.delete({ where: { id }, include: { account: true } });
  await log(admin, "delete", "adjustment", id, { account: a.account.name, amount: a.amount, reason: a.reason });
  revalidatePath("/finance");
}

// Correct the cost price of stock still on hand in one lot.
export async function updateLotCost(_prev, f) {
  try {
    const admin = await requireAdmin();
    const id = Number(f.get("id"));
    const unitCost = toSen(f.get("unitCost"));
    const reason = String(f.get("reason") || "").trim();
    if (!(unitCost > 0)) throw new Error("Enter a cost");
    if (!reason) throw new Error("Give a reason");
    const old = await db.stockBatch.findUniqueOrThrow({ where: { id }, include: { product: true } });
    await db.stockBatch.update({ where: { id }, data: { unitCost } });
    await log(admin, "lot_cost_change", "product", old.product.code, { lot: id, from: old.unitCost, to: unitCost, reason });
    revalidatePath("/finance");
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}
