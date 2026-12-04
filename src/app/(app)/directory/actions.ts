"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, clients, clientContacts, people } from "@/db";
import { requirePermission } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim() || null;
const n = (fd: FormData, k: string) => { const v = s(fd, k); return v ? Number(v) : undefined; };

export async function addClient(fd: FormData) {
  const me = await requirePermission("edit_project");
  const name = s(fd, "name");
  if (!name) throw new Error("Name required");
  await db.insert(clients).values({ companyId: me.companyId, name, notes: s(fd, "notes") });
  revalidatePath("/directory");
}

export async function addContact(clientId: string, fd: FormData) {
  const me = await requirePermission("edit_project");
  const [c] = await db.select().from(clients).where(and(eq(clients.id, clientId), eq(clients.companyId, me.companyId)));
  if (!c) throw new Error("Unknown client");
  const name = s(fd, "name");
  if (!name) throw new Error("Name required");
  await db.insert(clientContacts).values({ clientId, name, email: s(fd, "email"), phone: s(fd, "phone"), title: s(fd, "title"), decisionMaker: fd.get("decisionMaker") === "on" });
  revalidatePath("/directory");
}

export async function toggleContact(contactId: string, field: "decisionMaker" | "active") {
  const me = await requirePermission("edit_project");
  const [row] = await db.select({ cc: clientContacts, companyId: clients.companyId }).from(clientContacts).innerJoin(clients, eq(clients.id, clientContacts.clientId)).where(eq(clientContacts.id, contactId));
  if (!row || row.companyId !== me.companyId) throw new Error("Not found");
  await db.update(clientContacts).set({ [field]: !row.cc[field] }).where(eq(clientContacts.id, contactId));
  revalidatePath("/directory");
}

export async function addPerson(fd: FormData) {
  const me = await requirePermission("edit_project");
  const name = s(fd, "name");
  const kind = s(fd, "kind") as "talent" | "crew" | "contractor" | "location_contact";
  if (!name || !["talent", "crew", "contractor", "location_contact"].includes(kind)) throw new Error("Name and type required");
  await db.insert(people).values({
    companyId: me.companyId, kind, name, email: s(fd, "email"), phone: s(fd, "phone"), specialty: s(fd, "specialty"),
    rates: { halfDay: n(fd, "halfDay"), fullDay: n(fd, "fullDay"), gearPerDay: n(fd, "gearPerDay"), perDiem: n(fd, "perDiem") },
    gear: s(fd, "gear"), dietary: s(fd, "dietary"), emergencyContact: s(fd, "emergencyContact"), w9OnFile: fd.get("w9OnFile") === "on", notes: s(fd, "notes"),
  });
  revalidatePath("/directory");
}
