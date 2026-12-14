"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLinks({ links }) {
  const path = usePathname();
  return links.map((n) => {
    const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
    return (
      <Link key={n.href} href={n.href} prefetch
        className={`whitespace-nowrap rounded-md px-3 py-2 text-sm ${active ? "bg-slate-700 text-white" : "hover:bg-slate-800"}`}>{n.label}</Link>
    );
  });
}
