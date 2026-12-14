import "./globals.css";
import { getSettings } from "@/lib/settings";
import { getLang } from "@/lib/i18n-server";
import { DICTS } from "@/lib/i18n";
import { I18nProvider } from "@/components/I18n";
import CurrencyInit from "@/components/CurrencyInit";

export async function generateMetadata() {
  const s = await getSettings();
  return { title: s.companyName };
}

export default async function RootLayout({ children }) {
  const [s, lang] = await Promise.all([getSettings(), getLang()]);
  globalThis.__currencySymbol = s.currencySymbol;
  return (
    <html lang={lang}>
      <body className="bg-slate-50 text-slate-900">
        <CurrencyInit symbol={s.currencySymbol} />
        <I18nProvider lang={lang} dict={DICTS[lang] || {}}>{children}</I18nProvider>
      </body>
    </html>
  );
}
