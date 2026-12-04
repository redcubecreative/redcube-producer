import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, projects, clients, shootDays, locations, bookings, people, projectMembers, users, milestones } from "@/db";

export async function loadCallSheet(projectId: string) {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!project) return null;
  const [client] = project.clientId ? await db.select().from(clients).where(eq(clients.id, project.clientId)) : [];
  const [days, locs, books, members, ms] = await Promise.all([
    db.select().from(shootDays).where(eq(shootDays.projectId, projectId)).orderBy(shootDays.date),
    db.select().from(locations).where(eq(locations.projectId, projectId)),
    db.select({ b: bookings, p: people }).from(bookings).innerJoin(people, eq(people.id, bookings.personId)).where(eq(bookings.projectId, projectId)),
    db.select({ u: users }).from(projectMembers).innerJoin(users, eq(users.id, projectMembers.userId)).where(eq(projectMembers.projectId, projectId)),
    db.select().from(milestones).where(eq(milestones.projectId, projectId)),
  ]);
  const contactIds = locs.map((l) => l.contactPersonId).filter((x): x is string => !!x);
  const locContacts = contactIds.length ? await db.select().from(people).where(inArray(people.id, contactIds)) : [];
  const done = (key: string) => ms.find((m) => m.key === key)?.done;
  const has = (key: string) => ms.some((m) => m.key === key);
  const creativeKeys = ["script", "storyboard", "shotlist"].filter(has);
  const gates = [
    { label: "Crew booked", ok: !!done("crew") || books.some((x) => x.p.kind === "crew") },
    { label: "Creative done and client approved", ok: creativeKeys.length ? creativeKeys.every((k) => done(k)) : !!done("intake") },
    { label: "All talent secured", ok: has("talent") ? !!done("talent") : true },
    { label: "Locations set", ok: !!done("locations") || locs.length > 0 },
    { label: "Shoot day scheduled", ok: days.length > 0 },
  ];
  return { project, client, days, locs, locContacts, crew: books.filter((x) => x.p.kind !== "talent"), cast: books.filter((x) => x.p.kind === "talent"), team: members.map((m) => m.u), gates };
}

export type CallSheetData = NonNullable<Awaited<ReturnType<typeof loadCallSheet>>>;
