import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "../login/actions";

const NAV = [
  { href: "/", label: "Dashboard", roles: ["ADMIN", "SALES"] },
  { href: "/products", label: "Products & Stock", roles: ["ADMIN", "SALES"] },
  { href: "/orders", label: "Orders", roles: ["ADMIN", "SALES"] },
  { href: "/customers", label: "Customers", roles: ["ADMIN", "SALES"] },
  { href: "/review", label: "Order Review", roles: ["ADMIN"] },
  { href: "/invoices", label: "Invoices", roles: ["ADMIN", "SALES"] },
  { href: "/payments", label: "Payments", roles: ["ADMIN"] },
  { href: "/expenses", label: "Expenses", roles: ["ADMIN"] },
  { href: "/reports", label: "Reports", roles: ["ADMIN"] },
  { href: "/users", label: "Users", roles: ["ADMIN"] },
  { href: "/audit", label: "Audit Log", roles: ["ADMIN"] },
];

export default async function AppLayout({ children }) {
  const user = await requireUser();
  return (
    <div className="md:flex min-h-screen">
      <aside className="no-print md:w-56 bg-slate-900 text-slate-200 md:min-h-screen p-4 flex md:flex-col gap-1 overflow-x-auto">
        <div className="hidden md:block mb-4">
          <div className="font-semibold text-white">Sales & Accounts</div>
          <div className="text-xs text-slate-400">{user.name} · {user.role === "ADMIN" ? "Admin" : "Salesperson"}</div>
        </div>
        {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
          <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm hover:bg-slate-800">{n.label}</Link>
        ))}
        <form action={logout} className="md:mt-auto">
          <button className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 w-full text-left">Sign out</button>
        </form>
      </aside>
      <main className="flex-1 p-4 md:p-8 max-w-6xl">{children}</main>
    </div>
  );
}
