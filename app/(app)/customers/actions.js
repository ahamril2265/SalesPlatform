"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, isAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";
import { toSen } from "@/lib/money";
import { getSettings } from "@/lib/settings";

export async function saveCustomer(_prev, f) {
  try {
    const user = await requireUser();
    const id = Number(f.get("id") || 0);
    const s = (k) => String(f.get(k) || "").trim() || null;
    const data = { name: s("name"), regNo: s("regNo"), sstNo: s("sstNo"), phone: s("phone"), email: s("email"), address: s("address") };
    if (!data.name) throw new Error("Name is required");
    // Only admins set credit terms.
    if (isAdmin(user)) {
      data.creditLimit = toSen(f.get("creditLimit"));
      data.termsDays = Math.max(0, parseInt(f.get("termsDays") || "30", 10) || 0);
    } else if (!id) {
      data.termsDays = Number((await getSettings()).defaultTermsDays) || 30;
    }
    if (id) {
      if (!isAdmin(user)) throw new Error("Only admins can edit customers");
      await db.customer.update({ where: { id }, data });
      await log(user, "update", "customer", id, data);
    } else {
      const c = await db.customer.create({ data });
      await log(user, "create", "customer", c.id, data);
    }
    revalidatePath("/customers");
    return { ok: true };
  } catch (e) {
    return { error: e.message };
  }
}
