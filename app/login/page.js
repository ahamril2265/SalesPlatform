"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function Login() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form action={action} className="card w-full max-w-sm space-y-4">
        <div>
          <div className="text-xl font-semibold">Sales & Accounts</div>
          <div className="text-sm text-slate-500">Sign in to continue</div>
        </div>
        <div><label className="label">Email</label><input name="email" type="email" required className="input" autoFocus /></div>
        <div><label className="label">Password</label><input name="password" type="password" required className="input" /></div>
        {state?.error && <div className="text-sm text-red-600">{state.error}</div>}
        <button className="btn w-full justify-center" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
