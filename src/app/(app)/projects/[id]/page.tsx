import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, clients, projectTypes, milestones, deliverables, contracts, projectMembers, users, roles, activity, PERMISSIONS, PERMISSION_LABELS } from "@/db";
import { requireProject } from "@/lib/auth";
import { SECTION_LABEL } from "@/lib/templates";
import { aiConfigured } from "@/lib/ai";
import { ContractPanel } from "@/components/ContractPanel";
import { LogisticsPanel } from "@/components/LogisticsPanel";
import { IntakePanel } from "@/components/IntakePanel";
import { EmailsPanel } from "@/components/EmailsPanel";
import { removeProjectMember, saveProjectMember, setMilestoneDate, setStage, toggleMilestone } from "../actions";

const STAGES = ["setup", "pre", "production", "post", "delivered", "closed"] as const;
const STAGE_LABEL: Record<(typeof STAGES)[number], string> = { setup: "Setup", pre: "Pre-production", production: "Production", post: "Post-production", delivered: "Delivered", closed: "Closed" };

function fmt(d: string | null) {
  if (!d) return "";
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default async function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = (typeof sp.tab === "string" ? sp.tab : "pre") as "pre" | "logistics" | "production" | "post" | "emails" | "team" | "activity";
  const { user, project, perms } = await requireProject(id);
  const canEdit = perms.has("edit_project");

  const [client] = project.clientId ? await db.select().from(clients).where(eq(clients.id, project.clientId)) : [];
  const [type] = project.typeId ? await db.select().from(projectTypes).where(eq(projectTypes.id, project.typeId)) : [];
  const [ms, dels, cons, members, allUsers, roleList, log] = await Promise.all([
    db.select().from(milestones).where(eq(milestones.projectId, id)).orderBy(milestones.sortOrder),
    db.select().from(deliverables).where(eq(deliverables.projectId, id)),
    db.select().from(contracts).where(eq(contracts.projectId, id)),
    db.select().from(projectMembers).where(eq(projectMembers.projectId, id)),
    db.select().from(users).where(eq(users.companyId, user.companyId)).orderBy(users.isOutside, users.name),
    db.select().from(roles).where(eq(roles.companyId, user.companyId)).orderBy(roles.name),
    db.select().from(activity).where(eq(activity.projectId, id)).orderBy(desc(activity.createdAt)).limit(50),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const pct = ms.length ? Math.round((ms.filter((m) => m.done).length / ms.length) * 100) : 0;
  const userName = (uid: string | null) => allUsers.find((u) => u.id === uid)?.name ?? "";
  const tabs = [
    { key: "pre", label: SECTION_LABEL.pre }, { key: "logistics", label: "Shoot days, locations, crew" }, { key: "production", label: SECTION_LABEL.production }, { key: "post", label: SECTION_LABEL.post },
    { key: "emails", label: "Emails" }, { key: "team", label: "Team and access" }, { key: "activity", label: "Activity" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <Link href="/" className="muted hover:underline">← Dashboard</Link>
          <h1 className="h1 mt-1">{project.name}</h1>
          <p className="muted">{client?.name ?? "No client"} · {type?.name ?? "No type"} · first shoot {fmt(project.firstShootDate) || "not set"}</p>
        </div>
        <form action={setStage.bind(null, id)} className="flex items-center gap-2">
          <Link href={`/projects/${id}/callsheet`} className="btn-secondary">Call sheet</Link>
          <select name="stage" defaultValue={project.stage} className="input w-auto" disabled={!canEdit}>
            {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
          </select>
          {canEdit && <button className="btn-secondary">Update</button>}
        </form>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="card"><div className="muted">Progress</div><div className="text-2xl font-semibold">{pct}%</div><div className="mt-2 h-2 rounded bg-stone-100"><div className="h-2 rounded bg-red-700" style={{ width: `${pct}%` }} /></div></div>
        <div className="card"><div className="muted">Deliverables</div><div className="text-2xl font-semibold">{dels.length}</div><div className="muted">{dels.map((d) => d.name).join(", ") || "None yet"}</div></div>
        <div className="card"><div className="muted">Included revisions</div><div className="text-2xl font-semibold">{project.includedRevisions}</div><div className="muted">client rounds per deliverable</div></div>
        <div className="card"><div className="muted">Contract</div>
          {cons.length ? cons.map((c) => <div key={c.id} className="mt-1 text-sm"><div className="font-medium">{c.fileName}</div><div className="muted">{c.confirmedAt ? "Terms confirmed" : "Terms not confirmed yet"}</div></div>) : <div className="muted mt-1">No contract uploaded</div>}
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-b border-stone-200">
        {tabs.map((t) => (
          <Link key={t.key} href={`?tab=${t.key}`} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm ${tab === t.key ? "border-red-700 font-medium text-stone-900" : "border-transparent text-stone-500 hover:text-stone-800"}`}>{t.label}</Link>
        ))}
      </nav>

      {tab === "pre" && (
        <ContractPanel projectId={id} list={cons} canEdit={canEdit} aiReady={aiConfigured()}
          defaults={{ includedRevisions: project.includedRevisions, dueDate: project.dueDate, firstShootDate: project.firstShootDate, deliverables: dels.map((d) => d.name), ndaRequired: !!project.details.ndaRequired, overnight: !!project.details.overnight }} />
      )}

      {(tab === "pre" || tab === "production" || tab === "post") && (
        <section className="card">
          <ul className="divide-y">
            {ms.filter((m) => m.section === tab).map((m) => {
              const overdue = !m.done && m.dueDate && m.dueDate < today;
              return (
                <li key={m.id} className="flex flex-col gap-2 py-3 md:flex-row md:items-center">
                  <form action={toggleMilestone.bind(null, id, m.id)} className="flex flex-1 items-center gap-3">
                    <button disabled={!canEdit} aria-label={m.done ? "Mark not done" : "Mark done"} className={`flex h-5 w-5 items-center justify-center rounded border ${m.done ? "border-red-700 bg-red-700 text-white" : "border-stone-400 bg-white"}`}>{m.done ? "✓" : ""}</button>
                    <span className={m.done ? "text-stone-400 line-through" : ""}>{m.name}</span>
                    {overdue && <span className="chip bg-red-100 text-red-800">Overdue</span>}
                  </form>
                  <form action={setMilestoneDate.bind(null, id, m.id)} className="flex items-center gap-2">
                    <input type="date" name="dueDate" defaultValue={m.dueDate ?? ""} className="input w-40" disabled={!canEdit} />
                    {canEdit && <button className="btn-secondary">Set</button>}
                  </form>
                </li>
              );
            })}
            {ms.filter((m) => m.section === tab).length === 0 && <li className="muted py-3">No steps in this section for this project type.</li>}
          </ul>
        </section>
      )}

      {tab === "pre" && <IntakePanel projectId={id} clientId={project.clientId} details={project.details} canEdit={canEdit} canSend={perms.has("send_client_emails")} />}

      {tab === "emails" && <EmailsPanel projectId={id} canSend={perms.has("send_client_emails")} />}

      {tab === "logistics" && <LogisticsPanel projectId={id} companyId={user.companyId} canEdit={canEdit} />}

      {tab === "team" && (
        <section className="space-y-4">
          <p className="muted">Each person&apos;s access on this project is their company roles plus the project roles and checkboxes below. Outside people only see projects they are on.</p>
          {[...members.map((m) => ({ m, u: allUsers.find((u) => u.id === m.userId)! })), { m: null, u: null }].map(({ m, u }) => (
            <form key={u?.id ?? "add"} action={saveProjectMember.bind(null, id)} className="card space-y-3">
              <div className="flex items-center justify-between">
                {u ? (
                  <div><span className="font-medium">{u.name}</span> <span className="muted">{u.title}{u.isOutside ? " · outside" : ""}</span><input type="hidden" name="userId" value={u.id} /></div>
                ) : (
                  <div className="flex items-center gap-2"><span className="font-medium">Add someone</span>
                    <select name="userId" className="input w-auto" required defaultValue="">
                      <option value="" disabled>Choose a person…</option>
                      {allUsers.filter((x) => !members.some((mm) => mm.userId === x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}{x.isOutside ? " (outside)" : ""}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div>
                <div className="label">Project roles</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {roleList.map((r) => <label key={r.id} className="flex items-center gap-1"><input type="checkbox" name="roleIds" value={r.id} defaultChecked={m?.roleIds.includes(r.id)} disabled={!canEdit} />{r.name}</label>)}
                </div>
              </div>
              <div>
                <div className="label">Extra permissions on this project</div>
                <div className="grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  {PERMISSIONS.map((p) => <label key={p} className="flex items-center gap-1"><input type="checkbox" name="perms" value={p} defaultChecked={m?.extraPermissions.includes(p)} disabled={!canEdit} />{PERMISSION_LABELS[p]}</label>)}
                </div>
              </div>
              {canEdit && (
                <div className="flex gap-2">
                  <button className="btn-secondary">{u ? "Save" : "Add to project"}</button>
                  {u && u.id !== user.id && <button formAction={removeProjectMember.bind(null, id, u.id)} className="btn-secondary text-red-700">Remove</button>}
                </div>
              )}
            </form>
          ))}
        </section>
      )}

      {tab === "activity" && (
        <section className="card">
          <ul className="divide-y text-sm">
            {log.map((a) => <li key={a.id} className="flex justify-between py-2"><span>{a.detail ?? a.action}<span className="muted"> · {userName(a.userId)}</span></span><span className="muted">{a.createdAt.toLocaleString("en-US", { timeZone: "America/New_York" })}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
