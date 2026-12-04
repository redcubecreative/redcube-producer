import Link from "next/link";
import { eq, inArray } from "drizzle-orm";
import { db, clients, clientContacts, people } from "@/db";
import { requireUser } from "@/lib/auth";
import { addClient, addContact, addPerson, toggleContact } from "./actions";

const KINDS = [
  { key: "clients", label: "Clients" }, { key: "crew", label: "Crew" }, { key: "talent", label: "Talent" },
  { key: "contractor", label: "Post contractors" }, { key: "location_contact", label: "Location contacts" },
] as const;

export default async function DirectoryPage({ searchParams }: PageProps<"/directory">) {
  const me = await requireUser();
  const sp = await searchParams;
  const tab = (typeof sp.tab === "string" ? sp.tab : "clients") as (typeof KINDS)[number]["key"];
  const canEdit = me.permissions.has("edit_project");
  const money = (v?: number) => (v ? `$${v}` : "–");

  let body: React.ReactNode;
  if (tab === "clients") {
    const cl = await db.select().from(clients).where(eq(clients.companyId, me.companyId)).orderBy(clients.name);
    const contacts = cl.length ? await db.select().from(clientContacts).where(inArray(clientContacts.clientId, cl.map((c) => c.id))) : [];
    body = (
      <div className="space-y-4">
        {cl.map((c) => (
          <section key={c.id} className="card">
            <h2 className="h2">{c.name}</h2>
            <table className="mt-3 w-full text-sm">
              <thead><tr className="border-b text-left text-stone-500"><th className="py-1">Name</th><th>Email</th><th>Phone</th><th>Final say</th><th>Active</th></tr></thead>
              <tbody>{contacts.filter((x) => x.clientId === c.id).map((x) => (
                <tr key={x.id} className="border-b last:border-0">
                  <td className="py-2">{x.name}<div className="muted">{x.title}</div></td><td>{x.email}</td><td>{x.phone}</td>
                  <td><form action={toggleContact.bind(null, x.id, "decisionMaker")}><button disabled={!canEdit} className="chip">{x.decisionMaker ? "✓ Yes" : "No"}</button></form></td>
                  <td><form action={toggleContact.bind(null, x.id, "active")}><button disabled={!canEdit} className="chip">{x.active ? "Active" : "Inactive"}</button></form></td>
                </tr>
              ))}</tbody>
            </table>
            {canEdit && (
              <form action={addContact.bind(null, c.id)} className="mt-3 grid gap-2 md:grid-cols-6">
                <input name="name" placeholder="Name" className="input" required /><input name="title" placeholder="Title" className="input" />
                <input name="email" type="email" placeholder="Email" className="input" /><input name="phone" placeholder="Phone" className="input" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="decisionMaker" />Final say</label>
                <button className="btn-secondary">Add contact</button>
              </form>
            )}
          </section>
        ))}
        {canEdit && (
          <form action={addClient} className="card flex flex-col gap-2 md:flex-row">
            <input name="name" placeholder="New client name" className="input" required /><input name="notes" placeholder="Notes" className="input" />
            <button className="btn">Add client</button>
          </form>
        )}
      </div>
    );
  } else {
    const list = await db.select().from(people).where(eq(people.companyId, me.companyId)).orderBy(people.name);
    const rows = list.filter((p) => p.kind === tab);
    body = (
      <div className="space-y-4">
        <section className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-stone-500"><th className="py-1">Name</th><th>Specialty</th><th>Contact</th><th>Half / full day</th><th>Gear / day</th><th>W-9</th><th>Dietary</th></tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.id} className="border-b last:border-0 align-top">
                <td className="py-2 font-medium">{p.name}</td><td>{p.specialty}</td><td>{p.email}<div className="muted">{p.phone}</div></td>
                <td>{money(p.rates.halfDay)} / {money(p.rates.fullDay)}</td><td>{money(p.rates.gearPerDay)}</td>
                <td>{p.w9OnFile ? "On file" : "Missing"}</td><td>{p.dietary}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="muted py-3">Nobody here yet.</td></tr>}</tbody>
          </table>
        </section>
        {canEdit && (
          <form action={addPerson} className="card grid gap-3 md:grid-cols-4">
            <input type="hidden" name="kind" value={tab} />
            <h2 className="h2 md:col-span-4">Add to {KINDS.find((k) => k.key === tab)?.label}</h2>
            <input name="name" placeholder="Name" className="input" required />
            <input name="specialty" placeholder={tab === "crew" ? "e.g. DP, gaffer, audio" : tab === "contractor" ? "e.g. colorist, VO" : "Role / notes"} className="input" />
            <input name="email" type="email" placeholder="Email" className="input" /><input name="phone" placeholder="Phone" className="input" />
            <input name="halfDay" type="number" placeholder="Half-day rate" className="input" /><input name="fullDay" type="number" placeholder="Full-day rate" className="input" />
            <input name="gearPerDay" type="number" placeholder="Gear rental / day" className="input" /><input name="perDiem" type="number" placeholder="Per diem" className="input" />
            <input name="gear" placeholder="Camera / gear" className="input md:col-span-2" /><input name="dietary" placeholder="Dietary needs / allergies" className="input" />
            <input name="emergencyContact" placeholder="Emergency contact" className="input" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="w9OnFile" />W-9 on file</label>
            <div className="md:col-span-3"><button className="btn">Add</button></div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div><h1 className="h1">Directory</h1><p className="muted">Everyone RedCube works with, stored once and reused on every project.</p></div>
      <nav className="flex gap-1 overflow-x-auto border-b border-stone-200">
        {KINDS.map((k) => <Link key={k.key} href={`?tab=${k.key}`} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm ${tab === k.key ? "border-red-700 font-medium" : "border-transparent text-stone-500"}`}>{k.label}</Link>)}
      </nav>
      {body}
    </div>
  );
}
