"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, locations, shootDays, bookings, people, activity } from "@/db";
import { requireProject } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim() || null;

async function editable(projectId: string) {
  const a = await requireProject(projectId);
  if (!a.perms.has("edit_project")) throw new Error("Not allowed");
  return a;
}
const done = (projectId: string) => revalidatePath(`/projects/${projectId}`);

export async function addLocation(projectId: string, fd: FormData) {
  const { user } = await editable(projectId);
  const name = s(fd, "name");
  if (!name) throw new Error("Location name required");
  let contactPersonId: string | null = null;
  const contactName = s(fd, "contactName");
  if (contactName) {
    [{ id: contactPersonId }] = await db.insert(people).values({ companyId: user.companyId, kind: "location_contact", name: contactName, email: s(fd, "contactEmail"), phone: s(fd, "contactPhone") }).returning({ id: people.id });
  }
  await db.insert(locations).values({
    projectId, name, address: s(fd, "address"), parking: s(fd, "parking"), nearestHospital: s(fd, "nearestHospital"),
    contactPersonId, permitNeeded: fd.get("permitNeeded") === "on", coiNeeded: fd.get("coiNeeded") === "on",
  });
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "location_added", detail: `Added location ${name}` });
  done(projectId);
}

export async function removeLocation(projectId: string, locationId: string) {
  await editable(projectId);
  await db.update(shootDays).set({ locationId: null }).where(and(eq(shootDays.projectId, projectId), eq(shootDays.locationId, locationId)));
  await db.delete(locations).where(and(eq(locations.id, locationId), eq(locations.projectId, projectId)));
  done(projectId);
}

export async function addShootDay(projectId: string, fd: FormData) {
  const { user } = await editable(projectId);
  const date = s(fd, "date");
  if (!date) throw new Error("Date required");
  const locationId = s(fd, "locationId");
  if (locationId) {
    const [l] = await db.select().from(locations).where(and(eq(locations.id, locationId), eq(locations.projectId, projectId)));
    if (!l) throw new Error("Unknown location");
  }
  await db.insert(shootDays).values({ projectId, date, rainDate: s(fd, "rainDate"), generalCall: s(fd, "generalCall"), locationId, notes: s(fd, "notes") });
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "shoot_day_added", detail: `Added shoot day ${date}` });
  done(projectId);
}

export async function removeShootDay(projectId: string, dayId: string) {
  await editable(projectId);
  await db.delete(shootDays).where(and(eq(shootDays.id, dayId), eq(shootDays.projectId, projectId)));
  done(projectId);
}

export async function addBooking(projectId: string, fd: FormData) {
  const { user } = await editable(projectId);
  const personId = s(fd, "personId");
  const role = s(fd, "role");
  if (!personId || !role) throw new Error("Person and role required");
  const [p] = await db.select().from(people).where(and(eq(people.id, personId), eq(people.companyId, user.companyId)));
  if (!p) throw new Error("Unknown person");
  await db.insert(bookings).values({ projectId, personId, role, callTime: s(fd, "callTime"), rate: s(fd, "rate"), status: "confirmed" });
  await db.insert(activity).values({ companyId: user.companyId, projectId, userId: user.id, action: "booked", detail: `Booked ${p.name} as ${role}` });
  done(projectId);
}

export async function removeBooking(projectId: string, bookingId: string) {
  await editable(projectId);
  await db.delete(bookings).where(and(eq(bookings.id, bookingId), eq(bookings.projectId, projectId)));
  done(projectId);
}
