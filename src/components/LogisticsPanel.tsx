import { eq, inArray } from "drizzle-orm";
import { db, locations, shootDays, bookings, people } from "@/db";
import { addBooking, addLocation, addShootDay, removeBooking, removeLocation, removeShootDay } from "@/app/(app)/projects/logistics-actions";

export async function LogisticsPanel({ projectId, companyId, canEdit }: { projectId: string; companyId: string; canEdit: boolean }) {
  const [locs, days, books, directory] = await Promise.all([
    db.select().from(locations).where(eq(locations.projectId, projectId)),
    db.select().from(shootDays).where(eq(shootDays.projectId, projectId)).orderBy(shootDays.date),
    db.select({ b: bookings, p: people }).from(bookings).innerJoin(people, eq(people.id, bookings.personId)).where(eq(bookings.projectId, projectId)),
    db.select().from(people).where(eq(people.companyId, companyId)).orderBy(people.name),
  ]);
  const contactIds = locs.map((l) => l.contactPersonId).filter((x): x is string => !!x);
  const contacts = contactIds.length ? await db.select().from(people).where(inArray(people.id, contactIds)) : [];
  const locName = (id: string | null) => locs.find((l) => l.id === id)?.name ?? "No location";

  return (
    <div className="space-y-6">
      <section className="card">
        <h2 className="h2 mb-3">Shoot days</h2>
        <ul className="divide-y text-sm">
          {days.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2">
              <span><span className="font-medium">{d.date}</span> · call {d.generalCall ?? "TBD"} · {locName(d.locationId)}{d.rainDate ? ` · rain date ${d.rainDate}` : ""}</span>
              {canEdit && <form action={removeShootDay.bind(null, projectId, d.id)}><button className="text-red-700 hover:underline">Remove</button></form>}
            </li>
          ))}
          {days.length === 0 && <li className="muted py-2">No shoot days yet.</li>}
        </ul>
        {canEdit && (
          <form action={addShootDay.bind(null, projectId)} className="mt-3 grid gap-2 md:grid-cols-5">
            <input name="date" type="date" required className="input" aria-label="Shoot date" />
            <input name="generalCall" placeholder="General call (e.g. 7:00 AM)" className="input" />
            <select name="locationId" className="input" defaultValue=""><option value="">Location…</option>{locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <input name="rainDate" type="date" className="input" aria-label="Rain date" title="Rain / backup date" />
            <button className="btn-secondary">Add shoot day</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Locations</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {locs.map((l) => {
            const c = contacts.find((x) => x.id === l.contactPersonId);
            return (
              <div key={l.id} className="rounded-md border border-stone-200 p-3 text-sm">
                <div className="flex justify-between"><span className="font-medium">{l.name}</span>{canEdit && <form action={removeLocation.bind(null, projectId, l.id)}><button className="text-red-700 hover:underline">Remove</button></form>}</div>
                <div>{l.address}</div>
                {l.parking && <div className="muted">Parking: {l.parking}</div>}
                {l.nearestHospital && <div className="muted">Nearest hospital: {l.nearestHospital}</div>}
                {c && <div className="muted">Contact: {c.name} {c.phone} {c.email}</div>}
                <div className="mt-1 flex gap-2">{l.permitNeeded && <span className="chip">Permit needed</span>}{l.coiNeeded && <span className="chip">COI needed</span>}</div>
              </div>
            );
          })}
          {locs.length === 0 && <p className="muted">No locations yet.</p>}
        </div>
        {canEdit && (
          <form action={addLocation.bind(null, projectId)} className="mt-4 grid gap-2 md:grid-cols-3">
            <input name="name" placeholder="Place or company name" required className="input" />
            <input name="address" placeholder="Address" className="input md:col-span-2" />
            <input name="parking" placeholder="Parking notes" className="input" />
            <input name="nearestHospital" placeholder="Nearest hospital" className="input md:col-span-2" />
            <input name="contactName" placeholder="Location contact name" className="input" />
            <input name="contactEmail" type="email" placeholder="Contact email" className="input" />
            <input name="contactPhone" placeholder="Contact phone" className="input" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="permitNeeded" />Permit needed</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="coiNeeded" />Insurance certificate (COI) needed</label>
            <button className="btn-secondary">Add location</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Crew and talent booked</h2>
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-stone-500"><th className="py-1">Role</th><th>Name</th><th>Phone</th><th>Call time</th><th>Rate</th><th /></tr></thead>
          <tbody>
            {books.map(({ b, p }) => (
              <tr key={b.id} className="border-b last:border-0">
                <td className="py-2">{b.role}</td><td>{p.name} <span className="muted">{p.kind}</span></td><td>{p.phone}</td><td>{b.callTime}</td><td>{b.rate ? `$${b.rate}` : ""}</td>
                <td>{canEdit && <form action={removeBooking.bind(null, projectId, b.id)}><button className="text-red-700 hover:underline">Remove</button></form>}</td>
              </tr>
            ))}
            {books.length === 0 && <tr><td colSpan={6} className="muted py-2">Nobody booked yet. Ranked talent offers and crew booking emails come in Phase 3. For now, book people from the directory.</td></tr>}
          </tbody>
        </table>
        {canEdit && (
          <form action={addBooking.bind(null, projectId)} className="mt-3 grid gap-2 md:grid-cols-5">
            <select name="personId" required className="input" defaultValue=""><option value="" disabled>From directory…</option>{directory.filter((p) => p.kind === "crew" || p.kind === "talent" || p.kind === "contractor").map((p) => <option key={p.id} value={p.id}>{p.name} ({p.kind}{p.specialty ? `, ${p.specialty}` : ""})</option>)}</select>
            <input name="role" placeholder="Role (e.g. DP, Dad)" required className="input" />
            <input name="callTime" placeholder="Call time" className="input" />
            <input name="rate" type="number" placeholder="Rate ($)" className="input" />
            <button className="btn-secondary">Book</button>
          </form>
        )}
      </section>
    </div>
  );
}
