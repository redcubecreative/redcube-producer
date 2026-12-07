import bcrypt from "bcryptjs";
import { db, companies, users, roles, userRoles, groups, groupRoles, groupMembers, projectTypes, PERMISSIONS, type Permission } from "../db";
import { BASE_STEPS, DEFAULT_PROJECT_TYPES } from "./templates";

export const DEFAULT_ROLES: { name: string; description: string; permissions: Permission[] }[] = [
  { name: "Executive producer", description: "Full access to everything", permissions: [...PERMISSIONS] },
  { name: "Creative director", description: "Final internal approver for creative and cuts", permissions: ["view_all_projects", "edit_project", "approve_creative", "approve_cuts", "send_client_emails", "edit_budget"] },
  { name: "Editor", description: "Edits cuts; sees projects they are on", permissions: [] },
  { name: "Video producer", description: "Sees everything; approves and sends emails", permissions: ["view_all_projects", "send_client_emails"] },
  { name: "Project manager", description: "Views and tracks all projects", permissions: ["view_all_projects"] },
  { name: "Director", description: "Project role: directs and approves creative", permissions: ["edit_project", "approve_creative"] },
  { name: "Producer", description: "Project role: runs logistics, emails and budget", permissions: ["edit_project", "send_client_emails", "edit_budget"] },
  { name: "Viewer", description: "Can see a project, nothing else", permissions: [] },
];

/** Creates a company with default roles, groups and project types, plus its first admin. */
export async function createCompany(opts: { companyName: string; admin: { name: string; title?: string; email: string; password: string } }) {
  return db.transaction(async (tx) => {
    const [co] = await tx.insert(companies).values({ name: opts.companyName }).returning();
    const roleRows = await tx.insert(roles).values(DEFAULT_ROLES.map((r) => ({ ...r, companyId: co.id }))).returning();
    const R = Object.fromEntries(roleRows.map((r) => [r.name, r.id]));
    const [admin] = await tx.insert(users).values({
      companyId: co.id, name: opts.admin.name, title: opts.admin.title || "Executive producer",
      email: opts.admin.email.trim().toLowerCase(), passwordHash: await bcrypt.hash(opts.admin.password, 10),
    }).returning();
    await tx.insert(userRoles).values({ userId: admin.id, roleId: R["Executive producer"] });
    const [core] = await tx.insert(groups).values({ companyId: co.id, name: "Core team", description: "Staff" }).returning();
    const [post] = await tx.insert(groups).values({ companyId: co.id, name: "Post team", description: "Editors and finishing" }).returning();
    await tx.insert(groupMembers).values({ groupId: core.id, userId: admin.id });
    await tx.insert(groupRoles).values({ groupId: post.id, roleId: R.Editor });
    await tx.insert(projectTypes).values(DEFAULT_PROJECT_TYPES.map((t, i) => ({ companyId: co.id, name: t.name, defaults: t.defaults, steps: BASE_STEPS, sortOrder: i })));
    return { company: co, admin, roleIds: R, groupIds: { core: core.id, post: post.id } };
  });
}
