import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n-server";
import { LanguageSwitcher } from "@/components/I18n";
import NavLinks from "@/components/NavLinks";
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
  { href: "/finance", label: "Financial Audit", roles: ["ADMIN"] },
  { href: "/users", label: "Users", roles: ["ADMIN"] },
  { href: "/audit", label: "Audit Log", roles: ["ADMIN"] },
  { href: "/settings", label: "Business Settings", roles: ["ADMIN"] },
];

export default async function AppLayout({ children }) {
  const [user, s, t] = await Promise.all([requireUser(), getSettings(), getT()]);
  const links = NAV.filter((n) => n.roles.includes(user.role)).map((n) => ({ href: n.href, label: t(n.label) }));
  return (
    <div className="md:flex min-h-screen">
      <aside className="no-print md:w-60 bg-slate-900 text-slate-200 md:min-h-screen p-4 flex md:flex-col gap-1 overflow-x-auto md:sticky md:top-0 md:h-screen">
        <div className="hidden md:block mb-4">
          <div className="font-semibold text-white leading-tight">{s.companyName}</div>
          <div className="text-xs text-slate-400 mt-1">{user.name} · {user.role === "ADMIN" ? t("Admin") : t("Salesperson")}</div>
        </div>
        <NavLinks links={links} />
        <div className="md:mt-auto flex md:flex-col gap-2 pt-2">
              <LanguageSwitcher className="bg-slate-800 text-slate-100 border-slate-700" />
          <form action={logout}>
            <button className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 w-full text-left">{t("Sign out")}</button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8 max-w-6xl">{children}</main>
    </div>
  );
}
