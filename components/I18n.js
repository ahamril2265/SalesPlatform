"use client";
// Only the current language's dictionary is sent to the browser.
import { createContext, useContext } from "react";
import { useRouter } from "next/navigation";
import { LANGS, LANG_COOKIE } from "@/lib/i18n-langs";

const Ctx = createContext({ lang: "en", dict: {} });

export function I18nProvider({ lang, dict, children }) {
  return <Ctx.Provider value={{ lang, dict }}>{children}</Ctx.Provider>;
}

export function useT() {
  const { dict } = useContext(Ctx);
  return (s) => dict[s] ?? s;
}

export function LanguageSwitcher({ className = "" }) {
  const { lang } = useContext(Ctx);
  const router = useRouter();
  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => {
        document.cookie = `${LANG_COOKIE}=${e.target.value}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
      className={`rounded-md border px-2 py-1 text-sm text-slate-900 ${className}`}
    >
      {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
    </select>
  );
}
