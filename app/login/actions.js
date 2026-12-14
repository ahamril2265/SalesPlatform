"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { log } from "@/lib/audit";
import { SESSION_COOKIE, signSession, cookieOptions } from "@/lib/session";

export async function login(_prev, form) {
  const email = String(form.get("email") || "").trim().toLowerCase();
  const password = String(form.get("password") || "");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !user.active || !(await bcrypt.compare(password, user.password))) {
    await log(null, "login_failed", "user", null, email);
    return { error: "Wrong email or password." };
  }
  (await cookies()).set(SESSION_COOKIE, await signSession(user), cookieOptions);
  await log(user, "login", "user", user.id);
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
