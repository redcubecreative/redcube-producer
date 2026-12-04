import Link from "next/link";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, projects, clients, milestones, projectMembers } from "@/db";
import { requireUser } from "@/lib/auth";

const STAGE_COLUMNS = [
  { key: "setup", label: "Setup" }, { key: "pre", label: "Pre-production" }, { key: "production", label: "Production" },
  { key: "post", label: "Post-production" }, { key: "delivered", label: "Delivered" },
] as const;

export default async function Dashboard() {
  const user = await requireUser();
  let list = await db.select({ p: projects, clientName: clients.name }).from(projects)
    .leftJoin(clients, eq(clients.id, projects.clientId))
    .where(and(eq(projects.companyId, user.companyId), ne(projects.stage, "closed")));
  if (!user.permissions.has("view_all_projects")) {
    const mine = new Set((await db.select({ id: projectMembers.projectId }).from(projectMembers).where(eq(projectMembers.userId, user.id))).map((r) => r.id));
    list = list.filter((r) => mine.has(r.p.id));
  }
  const ids = list.map((r) => r.p.id);
  const ms = ids.length ? await db.select().from(milestones).where(inArray(milestones.projectId, ids)) : [];
  const today = new Date().toISOString().slice(0, 10);
  const in7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const overdue = ms.filter((m) => !m.done && m.dueDate && m.dueDate < today);
  const upcoming = ms.filter((m) => !m.done && m.dueDate && m.dueDate >= today && m.dueDate <= in7).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
  const pname = (pid: string) => list.find((r) => r.p.id === pid)?.p.name ?? "";
  const next = (pid: string) => ms.filter((m) => m.projectId === pid && !m.done).sort((a, b) => a.sortOrder - b.sortOrder)[0];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div><h1 className="h1">Dashboard</h1><p className="muted">{list.length} active project{list.length === 1 ? "" : "s"}</p></div>
        {user.permissions.has("edit_project") && <Link href="/projects/new" className="btn">Begin Project</Link>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-3">Overdue <span className="muted">({overdue.length})</span></h2>
          {overdue.length === 0 ? <p className="muted">Nothing overdue.</p> : (
            <ul className="space-y-2 text-sm">{overdue.map((m) => <li key={m.id}><Link className="hover:underline" href={`/projects/${m.projectId}?tab=${m.section}`}><span className="font-medium">{m.name}</span> · {pname(m.projectId)} <span className="text-red-700">due {m.dueDate}</span></Link></li>)}</ul>
          )}
        </section>
        <section className="card">
          <h2 className="h2 mb-3">Due in the next 7 days</h2>
          {upcoming.length === 0 ? <p className="muted">Nothing due this week.</p> : (
            <ul className="space-y-2 text-sm">{upcoming.map((m) => <li key={m.id}><Link className="hover:underline" href={`/projects/${m.projectId}?tab=${m.section}`}><span className="font-medium">{m.name}</span> · {pname(m.projectId)} <span className="muted">{m.dueDate}</span></Link></li>)}</ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {STAGE_COLUMNS.map((col) => (
          <section key={col.key} className="rounded-lg bg-stone-100 p-3">
            <h3 className="mb-2 text-sm font-semibold text-stone-600">{col.label}</h3>
            <div className="space-y-2">
              {list.filter((r) => r.p.stage === col.key).map(({ p, clientName }) => {
                const n = next(p.id);
                return (
                  <Link key={p.id} href={`/projects/${p.id}`} className="block rounded-md border border-stone-200 bg-white p-3 shadow-sm hover:border-red-300">
                    <div className="font-medium">{p.name}</div>
                    <div className="muted">{clientName ?? "No client"}</div>
                    {n && <div className="mt-2 text-xs text-stone-600">Next: {n.name}</div>}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
