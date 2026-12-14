import { NextResponse } from "next/server";
import { SESSION_COOKIE, readSession } from "./lib/session";

const ADMIN_ONLY = ["/review", "/payments", "/expenses", "/reports", "/users", "/audit", "/finance", "/settings"];

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  if (pathname === "/login") return NextResponse.next();
  const s = await readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!s) return NextResponse.redirect(new URL("/login", req.url));
  if (s.role !== "ADMIN" && ADMIN_ONLY.some((p) => pathname.startsWith(p)))
    return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|favicon.ico|api/health).*)"] };
