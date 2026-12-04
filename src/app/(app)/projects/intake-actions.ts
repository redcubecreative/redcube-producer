"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, projects, clients, clientContacts, secureLinks, messages, activity } from "@/db";
import { requireProject } from "@/lib/auth";
import { appUrl, newToken } from "@/lib/links";

export async function saveIntakeSetup(projectId: string, fd: FormData) {
  const { project, perms } = await requireProject(projectId);
  if (!perms.has("edit_project")) throw new Error("Not allowed");
  const concepts = [1, 2, 3].map((i) => ({ title: String(fd.get(`title${i}`) ?? "").trim(), summary: String(fd.get(`summary${i}`) ?? "").trim() })).filter((c) => c.title);
  const availableDates = String(fd.get("availableDates") ?? "").split(/[\s,]+/).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  await db.update(projects).set({ details: { ...project.details, concepts, availableDates } }).where(eq(projects.id, projectId));
  revalidatePath(`/projects/${projectId}`);
}

/** Creates one intake link per chosen client contact and drafts the email (Gmail sends it once connected). */
export async function createIntakeLinks(projectId: string, fd: FormData) {
  const { user, project, perms } = await requireProject(projectId);
  if (!perms.has("send_client_emails")) throw new Error("You can't send client emails on this project");
  if (!project.clientId) throw new Error("Set a client first");
  const [client] = await db.select().from(clients).where(eq(clients.id, project.clientId));
  const ids = fd.getAll("contactId").map(String);
  const contacts = (await db.select().from(clientContacts).where(eq(clientContacts.clientId, project.clientId))).filter((c) => ids.includes(c.id) && c.email);
  if (!contacts.length) throw new Error("Pick at least one client contact with an email");
  const concepts = project.details.concepts ?? [];
  for (const c of contacts) {
    const token = newToken();
    await db.insert(secureLinks).values({ token, projectId, purpose: "intake", recipientName: c.name, recipientEmail: c.email, expiresAt: new Date(Date.now() + 30 * 864e5) });
    const body = [
      `Hi ${c.name.split(" ")[0]},`,
      "",
      `Thanks for choosing RedCube Creative for ${project.name}. Our team put together three concepts for you:`,
      "",
      ...concepts.map((k, i) => `${i + 1}. ${k.title}: ${k.summary}`),
      "",
      "Please use this private link to pick your favorite concept, choose shoot dates from our available days, tell us who on your team should be involved, and upload your logos, a script if you have one, and any other files:",
      appUrl(`/l/intake/${token}`),
      "",
      "The link is just for you and expires in 30 days.",
      "",
      `${user.name}`,
      "RedCube Creative",
    ].join("\n");
    await db.insert(messages).values({ projectId, companyId: user.companyId, kind: "client_intake", toEmails: [c.email!], subject: `${client?.name ?? ""}: your concepts and project form`.trim(), body, status: "draft", createdBy: user.id });
  }
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "intake_links_created", detail: `Drafted intake emails to ${contacts.map((c) => c.name).join(", ")}` });
  revalidatePath(`/projects/${projectId}`);
}

export async function revokeLink(projectId: string, linkId: string) {
  const { perms } = await requireProject(projectId);
  if (!perms.has("edit_project")) throw new Error("Not allowed");
  await db.update(secureLinks).set({ revoked: true }).where(and(eq(secureLinks.id, linkId), eq(secureLinks.projectId, projectId)));
  revalidatePath(`/projects/${projectId}`);
}

export async function markMessage(projectId: string, messageId: string, status: "sent" | "cancelled") {
  const { perms } = await requireProject(projectId);
  if (!perms.has("send_client_emails")) throw new Error("Not allowed");
  await db.update(messages).set({ status, sentAt: status === "sent" ? new Date() : null }).where(and(eq(messages.id, messageId), eq(messages.projectId, projectId)));
  revalidatePath(`/projects/${projectId}`);
}
