import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n-server";
import { LanguageSwitcher } from "@/components/I18n";
import LoginForm from "./form";

export default async function Login() {
  const [s, t] = await Promise.all([getSettings(), getT()]);
  return (
    <div className="min-h-screen grid place-items-center p-4">
      <div className="w-full max-w-sm space-y-3">
        <div className="card space-y-4">
          <div>
            <div className="text-xl font-semibold">{s.companyName}</div>
            <div className="text-sm text-slate-500">{t("Sign in to continue")}</div>
          </div>
          <LoginForm />
        </div>
        <div className="flex justify-center"><LanguageSwitcher /></div>
      </div>
    </div>
  );
}
