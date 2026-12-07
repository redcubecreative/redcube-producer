/* Local dev seed: RedCube company with the four team members (password "changeme"). Run: npx tsx scripts/seed.ts
   Never run against production: use the /setup page there instead. */
import bcrypt from "bcryptjs";
import { db, companies, users, userRoles, groupMembers } from "../src/db";
import { createCompany } from "../src/lib/bootstrap";

async function main() {
  if ((await db.select().from(companies)).length) { console.log("Already seeded."); process.exit(0); }
  const { company, admin, roleIds: R, groupIds } = await createCompany({
    companyName: "RedCube Creative",
    admin: { name: "Brian", title: "Executive producer", email: "brian@redcube.local", password: "changeme" },
  });
  const pw = await bcrypt.hash("changeme", 10);
  const team = [
    { name: "Jonathan", title: "Creative director and editor", email: "jonathan@redcube.local", roles: ["Creative director", "Editor"], post: true },
    { name: "Christian", title: "Video producer", email: "christian@redcube.local", roles: ["Video producer"], post: false },
    { name: "Kevin", title: "Project manager", email: "kevin@redcube.local", roles: ["Project manager"], post: false },
  ];
  await db.insert(groupMembers).values({ groupId: groupIds.post, userId: admin.id });
  for (const t of team) {
    const [u] = await db.insert(users).values({ companyId: company.id, name: t.name, title: t.title, email: t.email, passwordHash: pw }).returning();
    await db.insert(userRoles).values(t.roles.map((r) => ({ userId: u.id, roleId: R[r] })));
    await db.insert(groupMembers).values([{ groupId: groupIds.core, userId: u.id }, ...(t.post ? [{ groupId: groupIds.post, userId: u.id }] : [])]);
  }
  console.log("Seeded RedCube Creative. Log in as brian@redcube.local / changeme");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
