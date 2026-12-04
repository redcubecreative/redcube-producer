import { eq } from "drizzle-orm";
import { db, users, roles, userRoles, groups, groupMembers, groupRoles, PERMISSIONS, PERMISSION_LABELS } from "@/db";
import { requirePermission } from "@/lib/auth";
import { addPerson, saveGroup, savePerson, saveRole } from "./actions";

export default async function TeamPage() {
  const me = await requirePermission("manage_team");
  const [people, roleList, groupList, ur, gm, gr] = await Promise.all([
    db.select().from(users).where(eq(users.companyId, me.companyId)).orderBy(users.isOutside, users.name),
    db.select().from(roles).where(eq(roles.companyId, me.companyId)).orderBy(roles.name),
    db.select().from(groups).where(eq(groups.companyId, me.companyId)).orderBy(groups.name),
    db.select().from(userRoles), db.select().from(groupMembers), db.select().from(groupRoles),
  ]);
  const has = (list: { a: string; b: string }[], a: string, b: string) => list.some((x) => x.a === a && x.b === b);
  const urL = ur.map((x) => ({ a: x.userId, b: x.roleId }));
  const gmL = gm.map((x) => ({ a: x.userId, b: x.groupId }));
  const grL = gr.map((x) => ({ a: x.groupId, b: x.roleId }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1">Team and access</h1>
        <p className="muted mt-1">Tick boxes to give people roles and put them in groups. Group members get the group&apos;s roles. Project-specific access is set on each project.</p>
      </div>

      <section className="card overflow-x-auto">
        <h2 className="h2 mb-4">People who can log in</h2>
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-stone-500">
            <th className="py-2 pr-4">Person</th><th className="py-2 pr-4">Title</th>
            <th className="py-2 pr-4">Roles</th><th className="py-2 pr-4">Groups</th>
            <th className="py-2 pr-4">Outside</th><th className="py-2 pr-4">Active</th><th />
          </tr></thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id} className="border-b align-top last:border-0">
                <td className="py-3 pr-4"><div className="font-medium">{p.name}</div><div className="muted">{p.email}</div></td>
                <td className="py-3 pr-4"><input form={`p-${p.id}`} name="title" defaultValue={p.title ?? ""} className="input min-w-40" /></td>
                <td className="py-3 pr-4"><div className="grid min-w-56 grid-cols-1 gap-1">
                  {roleList.map((r) => (
                    <label key={r.id} className="flex items-center gap-2"><input form={`p-${p.id}`} type="checkbox" name={`role:${r.id}`} defaultChecked={has(urL, p.id, r.id)} />{r.name}</label>
                  ))}
                </div></td>
                <td className="py-3 pr-4"><div className="grid gap-1">
                  {groupList.map((g) => (
                    <label key={g.id} className="flex items-center gap-2 whitespace-nowrap"><input form={`p-${p.id}`} type="checkbox" name={`group:${g.id}`} defaultChecked={has(gmL, p.id, g.id)} />{g.name}</label>
                  ))}
                </div></td>
                <td className="py-3 pr-4"><input form={`p-${p.id}`} type="checkbox" name="isOutside" defaultChecked={p.isOutside} aria-label="Outside person" /></td>
                <td className="py-3 pr-4"><input form={`p-${p.id}`} type="checkbox" name="active" defaultChecked={p.active} aria-label="Active" /></td>
                <td className="py-3"><form id={`p-${p.id}`} action={savePerson.bind(null, p.id)}><button className="btn-secondary">Save</button></form></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2 className="h2 mb-1">Add a person</h2>
        <p className="muted mb-4">Core team members, or outside people such as a friend directing or producing a project. Outside people only see projects they are added to, unless a role gives them more.</p>
        <form action={addPerson} className="grid gap-4 md:grid-cols-2">
          <div><label className="label">Name</label><input name="name" className="input" required /></div>
          <div><label className="label">Email</label><input name="email" type="email" className="input" required /></div>
          <div><label className="label">Title</label><input name="title" className="input" placeholder="e.g. Director" /></div>
          <div><label className="label">Temporary password</label><input name="password" type="text" minLength={8} className="input" required /></div>
          <div><span className="label">Roles</span><div className="grid grid-cols-2 gap-1 text-sm">{roleList.map((r) => <label key={r.id} className="flex items-center gap-2"><input type="checkbox" name={`role:${r.id}`} />{r.name}</label>)}</div></div>
          <div><span className="label">Groups</span><div className="grid gap-1 text-sm">{groupList.map((g) => <label key={g.id} className="flex items-center gap-2"><input type="checkbox" name={`group:${g.id}`} />{g.name}</label>)}</div>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" name="isOutside" />Outside person (not RedCube staff)</label></div>
          <div className="md:col-span-2"><button className="btn">Add person</button></div>
        </form>
      </section>

      <section className="card">
        <h2 className="h2 mb-1">Roles</h2>
        <p className="muted mb-4">A role is a bundle of permission checkboxes. Change a role here and everyone holding it changes too.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          {[...roleList, null].map((r) => (
            <form key={r?.id ?? "new"} action={saveRole.bind(null, r?.id ?? null)} className="rounded-md border border-stone-200 p-4">
              <div className="mb-3 grid gap-2 md:grid-cols-2">
                <input name="name" defaultValue={r?.name ?? ""} placeholder="New role name" className="input font-medium" required />
                <input name="description" defaultValue={r?.description ?? ""} placeholder="Description" className="input" />
              </div>
              <div className="grid gap-1 text-sm sm:grid-cols-2">
                {PERMISSIONS.map((p) => (
                  <label key={p} className="flex items-center gap-2"><input type="checkbox" name={`perm:${p}`} defaultChecked={r?.permissions.includes(p)} />{PERMISSION_LABELS[p]}</label>
                ))}
              </div>
              <button className="btn-secondary mt-3">{r ? "Save role" : "Add role"}</button>
            </form>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="h2 mb-1">Groups and teams</h2>
        <p className="muted mb-4">Members get every role ticked here. Add people to groups in the table above.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          {[...groupList, null].map((g) => (
            <form key={g?.id ?? "new"} action={saveGroup.bind(null, g?.id ?? null)} className="rounded-md border border-stone-200 p-4">
              <div className="mb-3 grid gap-2 md:grid-cols-2">
                <input name="name" defaultValue={g?.name ?? ""} placeholder="New group name" className="input font-medium" required />
                <input name="description" defaultValue={g?.description ?? ""} placeholder="Description" className="input" />
              </div>
              <div className="grid gap-1 text-sm sm:grid-cols-2">
                {roleList.map((r) => (
                  <label key={r.id} className="flex items-center gap-2"><input type="checkbox" name={`role:${r.id}`} defaultChecked={g ? has(grL, g.id, r.id) : false} />{r.name}</label>
                ))}
              </div>
              {g && <p className="muted mt-2">{gmL.filter((x) => x.b === g.id).length} members</p>}
              <button className="btn-secondary mt-3">{g ? "Save group" : "Add group"}</button>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
