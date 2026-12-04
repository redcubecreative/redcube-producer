"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, messages, secureLinks, milestones, activity } from "@/db";
import { requireProject } from "@/lib/auth";
import { loadCallSheet } from "@/lib/callsheet";
import { appUrl, newToken } from "@/lib/links";
import { addDays } from "@/lib/milestones";

const REMINDER_DAYS = [21, 10, 3];

export async function sendCallSheet(projectId: string, fd: FormData) {
  const { user, perms } = await requireProject(projectId);
  if (!perms.has("send_client_emails") && !perms.has("edit_project")) throw new Error("Not allowed");
  const data = await loadCallSheet(projectId);
  if (!data) throw new Error("Project not found");
  const override = fd.get("override") === "on";
  if (!override && data.gates.some((g) => !g.ok)) throw new Error("Not every gate is met yet. Tick 'send anyway' to override.");
  if (!data.days.length) throw new Error("Add a shoot day first");

  // One shared, read-only call sheet link that lasts until a week after the last shoot day.
  await db.update(secureLinks).set({ revoked: true }).where(and(eq(secureLinks.projectId, projectId), eq(secureLinks.purpose, "callsheet")));
  const token = newToken();
  const last = data.days.at(-1)!.date;
  await db.insert(secureLinks).values({ token, projectId, purpose: "callsheet", recipientName: "Cast and crew", expiresAt: new Date(addDays(last, 7) + "T23:59:00Z") });
  const url = appUrl(`/l/callsheet/${token}`);

  const emails = new Set<string>();
  for (const { p } of [...data.crew, ...data.cast]) if (p.email) emails.add(p.email);
  for (const u of data.team) emails.add(u.email);
  for (const c of data.locContacts) if (c.email) emails.add(c.email);
  const to = [...emails];
  const first = data.days[0];
  const body = (lead: string) => [
    lead, "",
    `Project: ${data.project.name}${data.client ? ` (${data.client.name})` : ""}`,
    ...data.days.map((d, i) => `Day ${i + 1}: ${d.date}, general call ${d.generalCall ?? "TBD"}, ${data.locs.find((l) => l.id === d.locationId)?.name ?? "location TBD"}`),
    "", `Current call sheet (always up to date): ${url}`, "",
    "Reply to this email if anything changes on your end.", "", user.name, "RedCube Creative",
  ].join("\n");

  await db.insert(messages).values({ projectId, companyId: user.companyId, kind: "call_sheet", toEmails: to, subject: `Call sheet: ${data.project.name}`, body: body("Here is the call sheet for our upcoming shoot."), status: "draft", createdBy: user.id });
  const today = new Date().toISOString().slice(0, 10);
  for (const n of REMINDER_DAYS) {
    const on = addDays(first.date, -n);
    if (on <= today) continue;
    await db.insert(messages).values({ projectId, companyId: user.companyId, kind: "reminder", toEmails: to, subject: `Reminder: ${data.project.name} shoots in ${n} days`, body: body(`A reminder that we shoot in ${n} days.`), status: "scheduled", scheduledFor: new Date(on + "T13:00:00Z"), createdBy: user.id });
  }
  await db.update(milestones).set({ done: true, doneAt: new Date() }).where(and(eq(milestones.projectId, projectId), eq(milestones.key, "callsheet")));
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "callsheet_sent", detail: `Drafted the call sheet to ${to.length} people and scheduled reminders` });
  revalidatePath(`/projects/${projectId}`);
}
