import type { CallSheetData } from "@/lib/callsheet";

const nice = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const mapLink = (a: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`;

export function CallSheet({ data }: { data: CallSheetData }) {
  const { project, client, days, locs, locContacts, crew, cast, team } = data;
  return (
    <div className="space-y-6 print:space-y-4">
      {days.length === 0 && <p className="muted">No shoot days scheduled yet.</p>}
      {days.map((day, i) => {
        const loc = locs.find((l) => l.id === day.locationId);
        const lc = locContacts.find((c) => c.id === loc?.contactPersonId);
        return (
          <article key={day.id} className="card break-after-page space-y-4">
            <header className="flex flex-wrap items-start justify-between gap-2 border-b pb-3">
              <div><div className="text-xs uppercase tracking-wide text-stone-500">Call sheet · Day {i + 1} of {days.length}</div><h2 className="text-xl font-semibold">{project.name}</h2><div className="muted">{client?.name}</div></div>
              <div className="text-right"><div className="font-semibold">{nice(day.date)}</div><div className="text-2xl font-bold text-red-700">General call {day.generalCall ?? "TBD"}</div>{day.rainDate && <div className="muted">Rain date {nice(day.rainDate)}</div>}</div>
            </header>
            <section className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="font-semibold">Location</h3>
                {loc ? (<div className="text-sm"><div>{loc.name}</div><div>{loc.address}</div>{loc.address && <a className="text-red-700 underline" href={mapLink(loc.address)}>Map</a>}{loc.parking && <div>Parking: {loc.parking}</div>}{lc && <div>On-site contact: {lc.name} {lc.phone}</div>}</div>) : <div className="muted">TBD</div>}
              </div>
              <div>
                <h3 className="font-semibold">Safety</h3>
                <div className="text-sm">Nearest hospital: {loc?.nearestHospital ?? "TBD"}<div className="muted">Weather and sunrise/sunset are added once the weather service is connected.</div></div>
              </div>
            </section>
            <section>
              <h3 className="font-semibold">Key contacts</h3>
              <ul className="text-sm">{team.map((u) => <li key={u.id}>{u.name} · {u.title} · {u.email}</li>)}</ul>
            </section>
            {cast.length > 0 && (
              <section>
                <h3 className="font-semibold">Cast</h3>
                <table className="w-full text-sm"><thead><tr className="border-b text-left text-stone-500"><th>Role</th><th>Name</th><th>Call</th><th>Phone</th><th>Dietary</th></tr></thead>
                  <tbody>{cast.map(({ b, p }) => <tr key={b.id} className="border-b last:border-0"><td className="py-1">{b.role}</td><td>{p.name}</td><td>{b.callTime ?? day.generalCall}</td><td>{p.phone}</td><td>{p.dietary}</td></tr>)}</tbody></table>
              </section>
            )}
            <section>
              <h3 className="font-semibold">Crew</h3>
              <table className="w-full text-sm"><thead><tr className="border-b text-left text-stone-500"><th>Role</th><th>Name</th><th>Call</th><th>Phone</th><th>Dietary</th></tr></thead>
                <tbody>{crew.map(({ b, p }) => <tr key={b.id} className="border-b last:border-0"><td className="py-1">{b.role}</td><td>{p.name}</td><td>{b.callTime ?? day.generalCall}</td><td>{p.phone}</td><td>{p.dietary}</td></tr>)}
                {crew.length === 0 && <tr><td colSpan={5} className="muted py-1">No crew booked yet.</td></tr>}</tbody></table>
            </section>
            {(day.notes || project.details.notes) && <section><h3 className="font-semibold">Notes</h3><p className="text-sm">{day.notes ?? project.details.notes}</p></section>}
            <p className="muted text-xs">Shot schedule for the day is added in Phase 4.</p>
          </article>
        );
      })}
    </div>
  );
}
