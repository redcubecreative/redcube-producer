"use server";
import bcrypt from "bcryptjs";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, users, roles, userRoles, groups, groupRoles, groupMembers, activity, PERMISSIONS, type Permission } from "@/db";
import { requirePermission } from "@/lib/auth";

const ids = (fd: FormData, prefix: string) =>
  [...fd.keys()].filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));

async function companyRoleIds(companyId: string, wanted: string[]) {
  if (!wanted.length) return [];
  const rows = await db.select({ id: roles.id }).from(roles).where(and(eq(roles.companyId, companyId), inArray(roles.id, wanted)));
  return rows.map((r) => r.id);
}
async function companyGroupIds(companyId: string, wanted: string[]) {
  if (!wanted.length) return [];
  const rows = await db.select({ id: groups.id }).from(groups).where(and(eq(groups.companyId, companyId), inArray(groups.id, wanted)));
  return rows.map((r) => r.id);
}

export async function savePerson(userId: string, fd: FormData) {
  const me = await requirePermission("manage_team");
  const [u] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.companyId, me.companyId)));
  if (!u) throw new Error("Not found");
  const roleIds = await companyRoleIds(me.companyId, ids(fd, "role:"));
  const groupIds = await companyGroupIds(me.companyId, ids(fd, "group:"));
  await db.update(users).set({
    title: String(fd.get("title") ?? "") || null,
    isOutside: fd.get("isOutside") === "on",
    active: fd.get("active") === "on",
  }).where(eq(users.id, userId));
  await db.delete(userRoles).where(eq(userRoles.userId, userId));
  if (roleIds.length) await db.insert(userRoles).values(roleIds.map((roleId) => ({ userId, roleId })));
  await db.delete(groupMembers).where(eq(groupMembers.userId, userId));
  if (groupIds.length) await db.insert(groupMembers).values(groupIds.map((groupId) => ({ userId, groupId })));
  await db.insert(activity).values({ companyId: me.companyId, userId: me.id, action: "access_changed", detail: `Updated access for ${u.name}` });
  revalidatePath("/team");
}

export async function addPerson(fd: FormData) {
  const me = await requirePermission("manage_team");
  const name = String(fd.get("name") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!name || !email || password.length < 8) throw new Error("Name, email and an 8+ character password are required");
  const [u] = await db.insert(users).values({
    companyId: me.companyId, name, email,
    title: String(fd.get("title") ?? "") || null,
    isOutside: fd.get("isOutside") === "on",
    passwordHash: await bcrypt.hash(password, 10),
  }).returning();
  const roleIds = await companyRoleIds(me.companyId, ids(fd, "role:"));
  if (roleIds.length) await db.insert(userRoles).values(roleIds.map((roleId) => ({ userId: u.id, roleId })));
  const groupIds = await companyGroupIds(me.companyId, ids(fd, "group:"));
  if (groupIds.length) await db.insert(groupMembers).values(groupIds.map((groupId) => ({ userId: u.id, groupId })));
  revalidatePath("/team");
}

export async function saveRole(roleId: string | null, fd: FormData) {
  const me = await requirePermission("manage_team");
  const permissions = ids(fd, "perm:").filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p));
  const name = String(fd.get("name") ?? "").trim();
  const description = String(fd.get("description") ?? "") || null;
  if (!name) throw new Error("Role name required");
  if (roleId) {
    await db.update(roles).set({ name, description, permissions }).where(and(eq(roles.id, roleId), eq(roles.companyId, me.companyId)));
  } else {
    await db.insert(roles).values({ companyId: me.companyId, name, description, permissions });
  }
  revalidatePath("/team");
}

export async function saveGroup(groupId: string | null, fd: FormData) {
  const me = await requirePermission("manage_team");
  const name = String(fd.get("name") ?? "").trim();
  if (!name) throw new Error("Group name required");
  const description = String(fd.get("description") ?? "") || null;
  let id = groupId;
  if (id) {
    await db.update(groups).set({ name, description }).where(and(eq(groups.id, id), eq(groups.companyId, me.companyId)));
  } else {
    [{ id }] = await db.insert(groups).values({ companyId: me.companyId, name, description }).returning({ id: groups.id });
  }
  const roleIds = await companyRoleIds(me.companyId, ids(fd, "role:"));
  await db.delete(groupRoles).where(eq(groupRoles.groupId, id!));
  if (roleIds.length) await db.insert(groupRoles).values(roleIds.map((roleId) => ({ groupId: id!, roleId })));
  revalidatePath("/team");
}
