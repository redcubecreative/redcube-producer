"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, contracts, projects, projectTypes, milestones, deliverables, activity, type ProjectDetails } from "@/db";
import { requireProject } from "@/lib/auth";
import { aiConfigured, extractContractTerms } from "@/lib/ai";
import { buildMilestones } from "@/lib/milestones";
import { saveUpload } from "@/lib/storage";

async function editable(projectId: string) {
  const access = await requireProject(projectId);
  if (!access.perms.has("edit_project")) throw new Error("Not allowed");
  return access;
}

/** Keep milestones in step with the project's type, flags and first shoot date. Done steps keep their dates. */
export async function syncSchedule(projectId: string) {
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!p?.typeId) return;
  const [t] = await db.select().from(projectTypes).where(eq(projectTypes.id, p.typeId));
  const wanted = buildMilestones(t?.steps ?? [], p.details, p.firstShootDate);
  const existing = await db.select().from(milestones).where(eq(milestones.projectId, projectId));
  for (const w of wanted) {
    const m = existing.find((e) => e.key === w.key);
    if (!m) await db.insert(milestones).values({ ...w, projectId });
    else if (!m.done && w.dueDate) await db.update(milestones).set({ dueDate: w.dueDate, sortOrder: w.sortOrder }).where(eq(milestones.id, m.id));
  }
}

export async function uploadContract(projectId: string, fd: FormData) {
  const { user } = await editable(projectId);
  const file = fd.get("contract");
  if (!(file instanceof File) || file.size === 0) throw new Error("Choose a PDF");
  if (file.type !== "application/pdf") throw new Error("Contract must be a PDF");
  const filePath = await saveUpload(user.companyId, file);
  await db.insert(contracts).values({ companyId: user.companyId, projectId, fileName: file.name, filePath, source: "upload" });
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "contract_uploaded", detail: `Uploaded contract ${file.name}` });
  revalidatePath(`/projects/${projectId}`);
}

export async function readContractWithClaude(projectId: string, contractId: string) {
  const { user } = await editable(projectId);
  if (!aiConfigured()) throw new Error("Claude isn't connected yet (no API key).");
  const [c] = await db.select().from(contracts).where(and(eq(contracts.id, contractId), eq(contracts.projectId, projectId)));
  if (!c) throw new Error("Contract not found");
  const terms = await extractContractTerms(c.filePath, { companyId: user.companyId, projectId, userId: user.id });
  await db.update(contracts).set({ extractedTerms: terms }).where(eq(contracts.id, c.id));
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "contract_read", detail: "Claude read the contract terms" });
  revalidatePath(`/projects/${projectId}`);
}

/** A person confirms (and can correct) the terms; they're applied to the project. */
export async function confirmContract(projectId: string, contractId: string, fd: FormData) {
  const { user, project } = await editable(projectId);
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const terms = {
    includedRevisions: s("includedRevisions") ? Number(s("includedRevisions")) : undefined,
    dueDate: s("dueDate") || undefined,
    shootDates: s("shootDates").split(/[\s,]+/).filter(Boolean),
    deliverables: s("deliverables").split("\n").map((x) => x.trim()).filter(Boolean).map((name) => ({ name })),
    totalPrice: s("totalPrice") || undefined,
    ndaRequired: fd.get("ndaRequired") === "on",
    overnight: fd.get("overnight") === "on",
    notes: s("notes") || undefined,
  };
  await db.update(contracts).set({ extractedTerms: terms, confirmedBy: user.id, confirmedAt: new Date() }).where(and(eq(contracts.id, contractId), eq(contracts.projectId, projectId)));

  const details: ProjectDetails = { ...project.details, ndaRequired: terms.ndaRequired, overnight: terms.overnight };
  await db.update(projects).set({
    details,
    includedRevisions: terms.includedRevisions ?? project.includedRevisions,
    dueDate: terms.dueDate ?? project.dueDate,
    firstShootDate: terms.shootDates.sort()[0] ?? project.firstShootDate,
  }).where(eq(projects.id, projectId));

  const have = new Set((await db.select({ name: deliverables.name }).from(deliverables).where(eq(deliverables.projectId, projectId))).map((d) => d.name.toLowerCase()));
  const add = terms.deliverables.filter((d) => !have.has(d.name.toLowerCase()));
  if (add.length) await db.insert(deliverables).values(add.map((d) => ({ projectId, name: d.name })));

  await syncSchedule(projectId);
  await db.update(milestones).set({ done: true, doneAt: new Date() }).where(and(eq(milestones.projectId, projectId), eq(milestones.key, "contract")));
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "contract_confirmed", detail: `${user.name} confirmed the contract terms` });
  revalidatePath(`/projects/${projectId}`);
}
