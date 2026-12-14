"use client";
import { useActionState } from "react";
import { login } from "./actions";
import { useT } from "@/components/I18n";

export default function LoginForm() {
  const t = useT();
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4">
      <div><label className="label">{t("Email")}</label><input name="email" type="email" required className="input" autoFocus /></div>
      <div><label className="label">{t("Password")}</label><input name="password" type="password" required className="input" /></div>
      {state?.error && <div className="text-sm text-red-600">{t(state.error)}</div>}
      <button className="btn w-full justify-center" disabled={pending}>{pending ? t("Signing in…") : t("Sign in")}</button>
    </form>
  );
}
