import { eq } from "drizzle-orm";
import { db, clients, projectTypes, users, roles } from "@/db";
import { requirePermission } from "@/lib/auth";
import { BeginProjectForm } from "./form";

export default async function NewProjectPage() {
  const me = await requirePermission("edit_project");
  const [cl, types, people, roleList] = await Promise.all([
    db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.companyId, me.companyId)).orderBy(clients.name),
    db.select({ id: projectTypes.id, name: projectTypes.name, defaults: projectTypes.defaults }).from(projectTypes).where(eq(projectTypes.companyId, me.companyId)).orderBy(projectTypes.sortOrder),
    db.select({ id: users.id, name: users.name, title: users.title, isOutside: users.isOutside }).from(users).where(eq(users.companyId, me.companyId)).orderBy(users.isOutside, users.name),
    db.select({ id: roles.id, name: roles.name }).from(roles).where(eq(roles.companyId, me.companyId)).orderBy(roles.name),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="h1">Begin Project</h1><p className="muted mt-1">Fill in the basics and hit create. The timeline, steps and checklist come from the project type.</p></div>
      <BeginProjectForm clients={cl} types={types} people={people} roles={roleList} meId={me.id} />
    </div>
  );
}
