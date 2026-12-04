"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  db, projects, projectTypes, clients, projectMembers, deliverables, milestones, contracts, users, roles, activity,
  PERMISSIONS, type Permission, type ProjectDetails,
} from "@/db";
import { requirePermission, requireProject } from "@/lib/auth";
import { buildMilestones } from "@/lib/milestones";

const bool = (fd: FormData, k: string) => fd.get(k) === "on";
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function saveUpload(companyId: string, file: File) {
  const dir = path.join(process.cwd(), "uploads", companyId);
  await mkdir(dir, { recursive: true });
  const safe = file.name.replace(/[^\w.\- ]+/g, "_");
  const p = path.join(dir, `${randomUUID()}-${safe}`);
  await writeFile(p, Buffer.from(await file.arrayBuffer()));
  return p;
}

export async function createProject(fd: FormData) {
  const me = await requirePermission("edit_project");

  let clientId = str(fd, "clientId") || null;
  const newClient = str(fd, "newClient");
  if (!clientId && newClient) {
    [{ id: clientId }] = await db.insert(clients).values({ companyId: me.companyId, name: newClient }).returning({ id: clients.id });
  }
  if (clientId) {
    const [c] = await db.select().from(clients).where(and(eq(clients.id, clientId), eq(clients.companyId, me.companyId)));
    if (!c) throw new Error("Unknown client");
  }

  const typeId = str(fd, "typeId") || null;
  const [type] = typeId ? await db.select().from(projectTypes).where(and(eq(projectTypes.id, typeId), eq(projectTypes.companyId, me.companyId))) : [];

  const details: ProjectDetails = {
    location: str(fd, "location") === "studio" ? "studio" : "on_location",
    multipleLocations: bool(fd, "multipleLocations"),
    talentRequired: bool(fd, "talentRequired"),
    scriptRequired: bool(fd, "scriptRequired"),
    storyboardRequired: bool(fd, "storyboardRequired"),
    shotListRequired: bool(fd, "shotListRequired"),
    ndaRequired: bool(fd, "ndaRequired"),
    overnight: bool(fd, "overnight"),
    shootDays: Number(str(fd, "shootDays") || 1),
    notes: str(fd, "notes") || undefined,
  };
  const firstShootDate = str(fd, "firstShootDate") || null;
  const name = str(fd, "name");
  if (!name) throw new Error("Project name required");

  const [project] = await db.insert(projects).values({
    companyId: me.companyId, name, clientId, typeId: type?.id ?? null, stage: "pre", details,
    includedRevisions: Number(str(fd, "includedRevisions") || 2),
    firstShootDate, dueDate: str(fd, "dueDate") || null,
    budgetPlanned: str(fd, "budget") || null, createdBy: me.id,
  }).returning();

  // Team: creator always included; others by checkbox, each with project roles.
  const companyUsers = await db.select({ id: users.id }).from(users).where(eq(users.companyId, me.companyId));
  const companyRoles = new Set((await db.select({ id: roles.id }).from(roles).where(eq(roles.companyId, me.companyId))).map((r) => r.id));
  const memberIds = new Set([me.id, ...companyUsers.map((u) => u.id).filter((id) => bool(fd, `member:${id}`))]);
  await db.insert(projectMembers).values([...memberIds].map((userId) => ({
    projectId: project.id, userId,
    roleIds: fd.getAll(`roles:${userId}`).map(String).filter((r) => companyRoles.has(r)),
    extraPermissions: [] as Permission[],
  })));

  const dels = str(fd, "deliverables").split("\n").map((s) => s.trim()).filter(Boolean);
  if (dels.length) await db.insert(deliverables).values(dels.map((n) => ({ projectId: project.id, name: n })));

  const ms = buildMilestones(type?.steps ?? [], details, firstShootDate);
  if (ms.length) await db.insert(milestones).values(ms.map((m) => ({ ...m, projectId: project.id, done: m.key === "details" })));

  const file = fd.get("contract");
  if (file instanceof File && file.size > 0) {
    if (file.type !== "application/pdf") throw new Error("Contract must be a PDF");
    const filePath = await saveUpload(me.companyId, file);
    await db.insert(contracts).values({ companyId: me.companyId, projectId: project.id, fileName: file.name, filePath, source: "upload" });
  }

  await db.insert(activity).values({ companyId: me.companyId, projectId: project.id, userId: me.id, action: "project_created", detail: `${me.name} began the project` });
  redirect(`/projects/${project.id}`);
}

export async function toggleMilestone(projectId: string, milestoneId: string) {
  const { user, perms } = await requireProject(projectId);
  if (!perms.has("edit_project")) throw new Error("Not allowed");
  const [m] = await db.select().from(milestones).where(and(eq(milestones.id, milestoneId), eq(milestones.projectId, projectId)));
  if (!m) return;
  await db.update(milestones).set({ done: !m.done, doneAt: m.done ? null : new Date() }).where(eq(milestones.id, m.id));
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: m.done ? "milestone_reopened" : "milestone_done", detail: m.name });
  revalidatePath(`/projects/${projectId}`);
}

export async function setMilestoneDate(projectId: string, milestoneId: string, fd: FormData) {
  const { perms } = await requireProject(projectId);
  if (!perms.has("edit_project")) throw new Error("Not allowed");
  await db.update(milestones).set({ dueDate: str(fd, "dueDate") || null }).where(and(eq(milestones.id, milestoneId), eq(milestones.projectId, projectId)));
  revalidatePath(`/projects/${projectId}`);
}

/** Add or update one project member: roles + per-permission checkboxes. */
export async function saveProjectMember(projectId: string, fd: FormData) {
  const { user, perms } = await requireProject(projectId);
  if (!perms.has("manage_team") && !perms.has("edit_project")) throw new Error("Not allowed");
  const userId = str(fd, "userId");
  const [target] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.companyId, user.companyId)));
  if (!target) throw new Error("Unknown person");
  const companyRoles = new Set((await db.select({ id: roles.id }).from(roles).where(eq(roles.companyId, user.companyId))).map((r) => r.id));
  const roleIds = fd.getAll("roleIds").map(String).filter((r) => companyRoles.has(r));
  const extra = fd.getAll("perms").map(String).filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p));
  // Only someone who can manage the team may hand out team/settings powers.
  const safeExtra = perms.has("manage_team") ? extra : extra.filter((p) => p !== "manage_team" && p !== "manage_settings");
  await db.insert(projectMembers).values({ projectId, userId, roleIds, extraPermissions: safeExtra })
    .onConflictDoUpdate({ target: [projectMembers.projectId, projectMembers.userId], set: { roleIds, extraPermissions: safeExtra } });
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "member_saved", detail: `Updated ${target.name}'s project access` });
  revalidatePath(`/projects/${projectId}`);
}

export async function removeProjectMember(projectId: string, userId: string) {
  const { user, perms } = await requireProject(projectId);
  if (!perms.has("manage_team") && !perms.has("edit_project")) throw new Error("Not allowed");
  await db.delete(projectMembers).where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "member_removed", detail: "Removed a project member" });
  revalidatePath(`/projects/${projectId}`);
}

export async function setStage(projectId: string, fd: FormData) {
  const { perms } = await requireProject(projectId);
  if (!perms.has("edit_project")) throw new Error("Not allowed");
  const stage = str(fd, "stage") as typeof projects.$inferSelect.stage;
  await db.update(projects).set({ stage }).where(eq(projects.id, projectId));
  revalidatePath(`/projects/${projectId}`);
}

