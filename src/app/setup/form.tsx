"use client";
import { useActionState } from "react";
import { setupWorkspace } from "./actions";

export function SetupForm({ needsCode }: { needsCode: boolean }) {
  const [state, action, pending] = useActionState(setupWorkspace, null);
  const v = state?.values;
  return (
    <form action={action} className="space-y-3">
      {needsCode && <label className="block"><span className="label">Setup code</span><input name="code" className="input" required /></label>}
      <label className="block"><span className="label">Company name</span><input name="company" className="input" key={`c${v?.company}`} defaultValue={v?.company ?? "RedCube Creative"} required /></label>
      <label className="block"><span className="label">Your name</span><input name="name" className="input" key={`n${v?.name}`} defaultValue={v?.name} required /></label>
      <label className="block"><span className="label">Your title</span><input name="title" className="input" key={`t${v?.title}`} defaultValue={v?.title ?? "Executive producer"} /></label>
      <label className="block"><span className="label">Your email</span><input name="email" type="email" className="input" key={`e${v?.email}`} defaultValue={v?.email} required /></label>
      <label className="block"><span className="label">Password (10+ characters)</span><input name="password" type="password" className="input" minLength={10} required /></label>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Setting up…" : "Create workspace"}</button>
    </form>
  );
}
