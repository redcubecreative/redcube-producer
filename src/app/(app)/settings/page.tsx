import { eq } from "drizzle-orm";
import { db, projectTypes } from "@/db";
import { requirePermission } from "@/lib/auth";
import { saveType } from "./actions";

const FLAGS: [string, string][] = [
  ["talentRequired", "Talent"], ["scriptRequired", "Script"], ["storyboardRequired", "Storyboard"], ["shotListRequired", "Shot list"],
  ["multipleLocations", "Multiple locations"], ["overnight", "Overnight"], ["ndaRequired", "NDA"],
];

export default async function SettingsPage() {
  const me = await requirePermission("manage_settings");
  const types = await db.select().from(projectTypes).where(eq(projectTypes.companyId, me.companyId)).orderBy(projectTypes.sortOrder);
  return (
    <div className="space-y-6">
      <div><h1 className="h1">Project types</h1><p className="muted">Each type pre-ticks the Begin Project checklist. Ticked items add their steps to the project timeline.</p></div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[...types, null].map((t) => (
          <form key={t?.id ?? "new"} action={saveType.bind(null, t?.id ?? null)} className="card space-y-3">
            <input name="name" defaultValue={t?.name ?? ""} placeholder="New project type" className="input font-medium" required />
            <div className="grid grid-cols-2 gap-1 text-sm">
              {FLAGS.map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" name={k} defaultChecked={Boolean(t?.defaults[k])} />{l}</label>)}
            </div>
            <label className="flex items-center gap-2 text-sm">Default shoot days <input name="shootDays" type="number" min={1} defaultValue={Number(t?.defaults.shootDays ?? 1)} className="input w-20" /></label>
            <button className="btn-secondary">{t ? "Save" : "Add type"}</button>
          </form>
        ))}
      </div>
    </div>
  );
}
