/* Seeds RedCube's company, team, roles, groups and project types. Run: npx tsx scripts/seed.ts */
import bcrypt from "bcryptjs";
import { db, companies, users, roles, userRoles, groups, groupRoles, groupMembers, projectTypes, PERMISSIONS, type Permission } from "../src/db";
import { BASE_STEPS, DEFAULT_PROJECT_TYPES } from "../src/lib/templates";

async function main() {
  const existing = await db.select().from(companies);
  if (existing.length) { console.log("Already seeded."); process.exit(0); }

  const [co] = await db.insert(companies).values({ name: "RedCube Creative" }).returning();

  const roleDefs: { name: string; description: string; permissions: Permission[] }[] = [
    { name: "Executive producer", description: "Full access to everything", permissions: [...PERMISSIONS] },
    { name: "Creative director", description: "Final internal approver for creative and cuts", permissions: ["view_all_projects", "edit_project", "approve_creative", "approve_cuts", "send_client_emails", "edit_budget"] },
    { name: "Editor", description: "Edits cuts; sees projects they are on", permissions: [] },
    { name: "Video producer", description: "Sees everything; approves and sends emails", permissions: ["view_all_projects", "send_client_emails"] },
    { name: "Project manager", description: "Views and tracks all projects", permissions: ["view_all_projects"] },
    { name: "Director", description: "Project role: directs and approves creative", permissions: ["edit_project", "approve_creative"] },
    { name: "Producer", description: "Project role: runs logistics, emails and budget", permissions: ["edit_project", "send_client_emails", "edit_budget"] },
    { name: "Viewer", description: "Can see a project, nothing else", permissions: [] },
  ];
  const roleRows = await db.insert(roles).values(roleDefs.map((r) => ({ ...r, companyId: co.id }))).returning();
  const R = Object.fromEntries(roleRows.map((r) => [r.name, r.id]));

  const pw = await bcrypt.hash("changeme", 10);
  const team = [
    { name: "Brian", title: "Executive producer", email: "brian@redcube.local", roles: ["Executive producer"] },
    { name: "Jonathan", title: "Creative director and editor", email: "jonathan@redcube.local", roles: ["Creative director", "Editor"] },
    { name: "Christian", title: "Video producer", email: "christian@redcube.local", roles: ["Video producer"] },
    { name: "Kevin", title: "Project manager", email: "kevin@redcube.local", roles: ["Project manager"] },
  ];
  const U: Record<string, string> = {};
  for (const t of team) {
    const [u] = await db.insert(users).values({ companyId: co.id, name: t.name, title: t.title, email: t.email, passwordHash: pw }).returning();
    U[t.name] = u.id;
    await db.insert(userRoles).values(t.roles.map((r) => ({ userId: u.id, roleId: R[r] })));
  }

  const [core] = await db.insert(groups).values({ companyId: co.id, name: "Core team", description: "RedCube staff" }).returning();
  const [post] = await db.insert(groups).values({ companyId: co.id, name: "Post team", description: "Editors and finishing" }).returning();
  await db.insert(groupMembers).values([...Object.values(U).map((userId) => ({ groupId: core.id, userId })), { groupId: post.id, userId: U.Jonathan }, { groupId: post.id, userId: U.Brian }]);
  await db.insert(groupRoles).values([{ groupId: post.id, roleId: R.Editor }]);

  await db.insert(projectTypes).values(DEFAULT_PROJECT_TYPES.map((t, i) => ({ companyId: co.id, name: t.name, defaults: t.defaults, steps: BASE_STEPS, sortOrder: i })));
  console.log("Seeded RedCube Creative. Log in as brian@redcube.local / changeme");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
