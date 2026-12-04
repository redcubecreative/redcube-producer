"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, projects, clientContacts, intakeSubmissions, secureLinks, milestones, activity } from "@/db";
import { findLink } from "@/lib/links";
import { saveUpload } from "@/app/(app)/projects/actions";

const MAX_FILE = 200 * 1024 * 1024;

export async function submitIntake(token: string, fd: FormData) {
  const link = await findLink(token, "intake");
  if (!link) throw new Error("This link has expired. Please ask RedCube for a new one.");
  const [project] = await db.select().from(projects).where(eq(projects.id, link.projectId));
  if (!project) throw new Error("Project not found");
  const s = (k: string) => String(fd.get(k) ?? "").trim();

  // Client team: keep / don't include / remove existing; add new people.
  const team: { name: string; email: string; finalSay: boolean }[] = [];
  if (project.clientId) {
    const existing = await db.select().from(clientContacts).where(eq(clientContacts.clientId, project.clientId));
    for (const c of existing) {
      const choice = s(`contact:${c.id}`);
      const finalSay = fd.get(`finalSay:${c.id}`) === "on";
      if (choice === "remove") await db.update(clientContacts).set({ active: false }).where(eq(clientContacts.id, c.id));
      else await db.update(clientContacts).set({ decisionMaker: finalSay }).where(eq(clientContacts.id, c.id));
      if (choice === "include") team.push({ name: c.name, email: c.email ?? "", finalSay });
    }
    for (let i = 0; i < 5; i++) {
      const name = s(`newName${i}`);
      if (!name) continue;
      const email = s(`newEmail${i}`);
      const finalSay = fd.get(`newFinalSay${i}`) === "on";
      await db.insert(clientContacts).values({ clientId: project.clientId, name, email: email || null, title: s(`newTitle${i}`) || null, decisionMaker: finalSay });
      team.push({ name, email, finalSay });
    }
  }

  const files: { kind: string; name: string; path: string }[] = [];
  for (const kind of ["script", "logos", "assets"]) {
    for (const f of fd.getAll(kind)) {
      if (f instanceof File && f.size > 0) {
        if (f.size > MAX_FILE) throw new Error(`${f.name} is too large (200 MB max).`);
        files.push({ kind, name: f.name, path: await saveUpload(project.companyId, f) });
      }
    }
  }

  const allowed = new Set(project.details.availableDates ?? []);
  const data = {
    from: { name: link.recipientName, email: link.recipientEmail },
    concept: s("concept"),
    conceptNotes: s("conceptNotes"),
    dates: fd.getAll("dates").map(String).filter((d) => allowed.has(d)),
    team,
    files,
    otherNotes: s("otherNotes"),
  };
  await db.insert(intakeSubmissions).values({ projectId: project.id, linkId: link.id, data });
  await db.update(secureLinks).set({ usedAt: new Date() }).where(eq(secureLinks.id, link.id));
  await db.update(milestones).set({ done: true, doneAt: new Date() }).where(and(eq(milestones.projectId, project.id), eq(milestones.key, "intake")));
  await db.insert(activity).values({ companyId: project.companyId, projectId: project.id, action: "intake_submitted", detail: `${link.recipientName ?? "The client"} submitted the intake form` });
  redirect(`/l/intake/${token}?done=1`);
}
