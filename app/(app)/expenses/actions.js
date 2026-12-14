"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { toSen } from "@/lib/money";

export async function addExpense(_prev, f) {
  try {
    const admin = await requireAdmin();
    const s = (k) => String(f.get(k) || "").trim();
    const data = { date: new Date(s("date") || Date.now()), supplier: s("supplier"), category: s("category") || "General",
      reference: s("reference") || null, amount: toSen(f.get("amount")), tax: toSen(f.get("tax")), notes: s("notes") || null };
    if (!data.supplier || data.amount <= 0) throw new Error("Supplier and amount are required");
    const e = await db.expense.create({ data });
    await log(admin, "create", "expense", e.id, data);
    revalidatePath("/expenses"); revalidatePath("/reports");
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}

export async function deleteExpense(id) {
  const admin = await requireAdmin();
  const e = await db.expense.delete({ where: { id } });
  await log(admin, "delete", "expense", id, e);
  revalidatePath("/expenses");
}
