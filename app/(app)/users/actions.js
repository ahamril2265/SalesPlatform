"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { log } from "@/lib/audit";

export async function saveUser(_prev, f) {
  try {
    const admin = await requireAdmin();
    const id = Number(f.get("id") || 0);
    const email = String(f.get("email") || "").trim().toLowerCase();
    const name = String(f.get("name") || "").trim();
    const role = f.get("role") === "ADMIN" ? "ADMIN" : "SALES";
    const active = f.get("active") !== "off";
    const password = String(f.get("password") || "");
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("Name and a valid email are required");
    if (password && password.length < 8) throw new Error("Password must be at least 8 characters");
    if (id === admin.id && (role !== "ADMIN" || !active)) throw new Error("You cannot remove your own admin access");
    const data = { email, name, role, active, ...(password ? { password: await bcrypt.hash(password, 10) } : {}) };
    if (id) {
      await db.user.update({ where: { id }, data });
      await log(admin, "update", "user", id, { email, role, active, passwordChanged: !!password });
    } else {
      if (!password) throw new Error("Set a password for the new user");
      const u = await db.user.create({ data });
      await log(admin, "create", "user", u.id, { email, role });
    }
    revalidatePath("/users");
    return { ok: true };
  } catch (e) {
    return { error: e.code === "P2002" ? "That email is already used" : e.message };
  }
}
