"use client";
import { useState } from "react";
import { createProject } from "../actions";

type Opt = { id: string; name: string };
type TypeOpt = Opt & { defaults: Record<string, boolean | number> };
type Person = { id: string; name: string; title: string | null; isOutside: boolean };

const FLAGS: [string, string][] = [
  ["talentRequired", "On-camera talent to hire"],
  ["scriptRequired", "Script required"],
  ["storyboardRequired", "Storyboard required"],
  ["shotListRequired", "Shot list required"],
  ["multipleLocations", "Multiple locations"],
  ["overnight", "Overnight shoot (travel and lodging)"],
  ["ndaRequired", "NDA required"],
];

export function BeginProjectForm({ clients, types, people, roles, meId }: { clients: Opt[]; types: TypeOpt[]; people: Person[]; roles: Opt[]; meId: string }) {
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [shootDays, setShootDays] = useState(1);
  const [clientId, setClientId] = useState("");
  const [members, setMembers] = useState<Record<string, boolean>>({ [meId]: true });

  function pickType(id: string) {
    const t = types.find((x) => x.id === id);
    if (!t) return;
    const next: Record<string, boolean> = {};
    for (const [k] of FLAGS) next[k] = Boolean(t.defaults[k]);
    setFlags(next);
    if (typeof t.defaults.shootDays === "number") setShootDays(t.defaults.shootDays);
  }

  return (
    <form action={createProject} className="space-y-6">
      <section className="card space-y-4">
        <h2 className="h2">1. Contract</h2>
        <p className="muted">Drop in the signed PDF. Claude will read the terms for you to confirm on the project page. (Acrobat&apos;s &quot;signed and filed&quot; emails will arrive here automatically once Gmail is connected.)</p>
        <input type="file" name="contract" accept="application/pdf" className="block text-sm" />
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <h2 className="h2 md:col-span-2">2. Project and client</h2>
        <div className="md:col-span-2"><label className="label">Project name</label><input name="name" className="input" required placeholder="e.g. Coosa Valley CU – Spring commercial" /></div>
        <div>
          <label className="label">Client</label>
          <select name="clientId" className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">New client…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {!clientId && <div><label className="label">New client name</label><input name="newClient" className="input" /></div>}
        <div>
          <label className="label">Project type</label>
          <select name="typeId" className="input" required defaultValue="" onChange={(e) => pickType(e.target.value)}>
            <option value="" disabled>Choose…</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <span className="label">Where</span>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="location" value="on_location" defaultChecked />On location</label>
            <label className="flex items-center gap-2"><input type="radio" name="location" value="studio" />In studio</label>
          </div>
        </div>
      </section>

      <section className="card grid gap-4 md:grid-cols-2">
        <h2 className="h2 md:col-span-2">3. Details checklist</h2>
        <div className="grid gap-2 text-sm md:col-span-2 md:grid-cols-2">
          {FLAGS.map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" name={k} checked={!!flags[k]} onChange={(e) => setFlags({ ...flags, [k]: e.target.checked })} />{label}
            </label>
          ))}
        </div>
        <div><label className="label">Number of shoot days</label><input name="shootDays" type="number" min={1} value={shootDays} onChange={(e) => setShootDays(Number(e.target.value))} className="input" /></div>
        <div><label className="label">First shoot date (sets the timeline)</label><input name="firstShootDate" type="date" className="input" /></div>
        <div><label className="label">Included client revision rounds</label><input name="includedRevisions" type="number" min={0} defaultValue={2} className="input" /></div>
        <div><label className="label">Final delivery due</label><input name="dueDate" type="date" className="input" /></div>
        <div><label className="label">Planned budget ($)</label><input name="budget" type="number" min={0} step="0.01" className="input" /></div>
        <div className="md:col-span-2"><label className="label">Deliverables (one per line)</label><textarea name="deliverables" rows={3} className="input" placeholder={"60-second cut\n30-second cut\nSocial cut (9:16)"} /></div>
        <div className="md:col-span-2"><label className="label">Notes</label><textarea name="notes" rows={2} className="input" /></div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">4. Team for this project</h2>
        <p className="muted">Tick who is on the project and their roles here. Fine-tune individual permissions on the project page.</p>
        <div className="divide-y">
          {people.map((p) => (
            <div key={p.id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center">
              <label className="flex w-64 items-center gap-2 text-sm font-medium">
                <input type="checkbox" name={`member:${p.id}`} checked={!!members[p.id]} disabled={p.id === meId} onChange={(e) => setMembers({ ...members, [p.id]: e.target.checked })} />
                {p.name}<span className="muted font-normal">{p.isOutside ? "outside" : p.title}</span>
              </label>
              {members[p.id] && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {roles.map((r) => <label key={r.id} className="flex items-center gap-1"><input type="checkbox" name={`roles:${p.id}`} value={r.id} />{r.name}</label>)}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <button className="btn">Create project and build timeline</button>
    </form>
  );
}
