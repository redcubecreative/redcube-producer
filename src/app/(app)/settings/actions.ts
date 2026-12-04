"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, projectTypes } from "@/db";
import { requirePermission } from "@/lib/auth";
import { BASE_STEPS } from "@/lib/templates";

const FLAG_KEYS = ["talentRequired", "scriptRequired", "storyboardRequired", "shotListRequired", "multipleLocations", "overnight", "ndaRequired"];

export async function saveType(typeId: string | null, fd: FormData) {
  const me = await requirePermission("manage_settings");
  const name = String(fd.get("name") ?? "").trim();
  if (!name) throw new Error("Name required");
  const defaults: Record<string, boolean | number> = { shootDays: Number(fd.get("shootDays") || 1) };
  for (const k of FLAG_KEYS) defaults[k] = fd.get(k) === "on";
  if (typeId) {
    await db.update(projectTypes).set({ name, defaults }).where(and(eq(projectTypes.id, typeId), eq(projectTypes.companyId, me.companyId)));
  } else {
    await db.insert(projectTypes).values({ companyId: me.companyId, name, defaults, steps: BASE_STEPS, sortOrder: 99 });
  }
  revalidatePath("/settings");
}
