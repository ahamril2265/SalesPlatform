import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, readSession } from "./session";

// The signed-in, active user, or null. Role is always read from the database.
// One database lookup per request, however many components ask.
export const currentUser = cache(async () => {
  const s = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const u = await db.user.findUnique({ where: { id: s.uid } });
  return u?.active ? u : null;
});

export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "ADMIN") throw new Error("Admins only");
  return u;
}

export const isAdmin = (u) => u?.role === "ADMIN";
