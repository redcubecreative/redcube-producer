import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db, users, userRoles, roles, groupMembers, groupRoles, projectMembers, projects, type Permission } from "@/db";
import { readSessionUserId } from "./session";

export type CurrentUser = typeof users.$inferSelect & { permissions: Set<Permission> };

/** Company-wide permissions: roles held directly plus roles inherited from groups. */
export async function companyPermissions(userId: string): Promise<Set<Permission>> {
  const direct = await db.select({ roleId: userRoles.roleId }).from(userRoles).where(eq(userRoles.userId, userId));
  const viaGroups = await db
    .select({ roleId: groupRoles.roleId })
    .from(groupMembers)
    .innerJoin(groupRoles, eq(groupRoles.groupId, groupMembers.groupId))
    .where(eq(groupMembers.userId, userId));
  const roleIds = [...new Set([...direct, ...viaGroups].map((r) => r.roleId))];
  if (roleIds.length === 0) return new Set();
  const rows = await db.select({ permissions: roles.permissions }).from(roles).where(inArray(roles.id, roleIds));
  return new Set(rows.flatMap((r) => r.permissions));
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const uid = await readSessionUserId();
  if (!uid) return null;
  const [u] = await db.select().from(users).where(eq(users.id, uid));
  if (!u || !u.active) return null;
  return { ...u, permissions: await companyPermissions(u.id) };
});

export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export async function requirePermission(p: Permission): Promise<CurrentUser> {
  const u = await requireUser();
  if (!u.permissions.has(p)) redirect("/?denied=" + p);
  return u;
}

/** Permissions on one project: company perms + project roles + per-project checkboxes. */
export async function projectPermissions(user: CurrentUser, projectId: string) {
  const [project] = await db.select().from(projects).where(and(eq(projects.id, projectId), eq(projects.companyId, user.companyId)));
  if (!project) return null;
  const [member] = await db.select().from(projectMembers).where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, user.id)));
  if (!member && !user.permissions.has("view_all_projects")) return null;
  const perms = new Set<Permission>(user.permissions);
  if (member) {
    if (member.roleIds.length) {
      const rows = await db.select({ permissions: roles.permissions }).from(roles).where(inArray(roles.id, member.roleIds));
      rows.forEach((r) => r.permissions.forEach((p) => perms.add(p)));
    }
    member.extraPermissions.forEach((p) => perms.add(p));
  }
  return { project, perms, isMember: !!member };
}

export async function requireProject(projectId: string) {
  const user = await requireUser();
  const access = await projectPermissions(user, projectId);
  if (!access) redirect("/?denied=project");
  return { user, ...access };
}
