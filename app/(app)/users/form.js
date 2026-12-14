"use client";
import { useActionState } from "react";
import { saveUser } from "./actions";

export function UserForm({ u }) {
  const [s, action, pending] = useActionState(saveUser, null);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      {u && <input type="hidden" name="id" value={u.id} />}
      <div><label className="label">Name</label><input name="name" defaultValue={u?.name} required className="input" /></div>
      <div><label className="label">Email</label><input name="email" type="email" defaultValue={u?.email} required className="input" /></div>
      <div><label className="label">Role</label><select name="role" defaultValue={u?.role || "SALES"} className="input"><option value="SALES">Salesperson</option><option value="ADMIN">Admin</option></select></div>
      <div><label className="label">Status</label><select name="active" defaultValue={u && !u.active ? "off" : "on"} className="input"><option value="on">Active</option><option value="off">Disabled</option></select></div>
      <div className="col-span-2"><label className="label">{u ? "New password (leave blank to keep)" : "Password"}</label><input name="password" type="password" autoComplete="new-password" className="input" /></div>
      <div className="col-span-2 flex items-center gap-3"><button className="btn" disabled={pending}>Save</button>
        {s?.error && <span className="text-sm text-red-600">{s.error}</span>}{s?.ok && <span className="text-sm text-green-700">Saved.</span>}</div>
    </form>
  );
}
