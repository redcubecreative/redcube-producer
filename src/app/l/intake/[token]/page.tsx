import { eq } from "drizzle-orm";
import { db, projects, clients, clientContacts } from "@/db";
import { findLink } from "@/lib/links";
import { submitIntake } from "./actions";

function nice(d: string) {
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export default async function IntakePage({ params, searchParams }: PageProps<"/l/intake/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const link = await findLink(token, "intake");
  const shell = (body: React.ReactNode) => (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="flex items-center gap-3"><img src="/icon.svg" alt="" className="h-9 w-9" /><span className="font-semibold">RedCube Creative</span></div>
      {body}
    </main>
  );
  if (!link) return shell(<div className="card"><h1 className="h1">This link has expired</h1><p className="muted mt-2">Please contact RedCube Creative for a new link.</p></div>);
  if (sp.done) return shell(<div className="card"><h1 className="h1">Thank you!</h1><p className="mt-2">We&apos;ve got your choices and files. The RedCube team will be in touch with next steps.</p></div>);

  const [project] = await db.select().from(projects).where(eq(projects.id, link.projectId));
  const [client] = project.clientId ? await db.select().from(clients).where(eq(clients.id, project.clientId)) : [];
  const contacts = project.clientId ? (await db.select().from(clientContacts).where(eq(clientContacts.clientId, project.clientId))).filter((c) => c.active) : [];
  const concepts = project.details.concepts ?? [];
  const dates = project.details.availableDates ?? [];

  return shell(
    <form action={submitIntake.bind(null, token)} className="space-y-6">
      <div>
        <h1 className="h1">{project.name}</h1>
        <p className="muted mt-1">Hi {link.recipientName?.split(" ")[0]}, this form takes about 5 minutes. {client?.name}</p>
      </div>

      <section className="card space-y-3">
        <h2 className="h2">1. Pick your favorite concept</h2>
        {concepts.length === 0 && <p className="muted">Concepts will be shared separately.</p>}
        {concepts.map((c, i) => (
          <label key={i} className="flex gap-3 rounded-md border border-stone-200 p-3 hover:border-red-300">
            <input type="radio" name="concept" value={c.title} required className="mt-1" />
            <span><span className="font-medium">{i + 1}. {c.title}</span><span className="block text-sm text-stone-600">{c.summary}</span></span>
          </label>
        ))}
        <div><label className="label">Notes on that concept</label><textarea name="conceptNotes" rows={3} className="input" /></div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">2. Choose shoot dates</h2>
        <p className="muted">These are the days our production calendar has open. Pick all that work for you.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {dates.map((d) => <label key={d} className="flex items-center gap-2 rounded-md border border-stone-200 p-2 text-sm"><input type="checkbox" name="dates" value={d} />{nice(d)}</label>)}
          {dates.length === 0 && <p className="muted">We&apos;ll confirm dates with you directly.</p>}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">3. Your team</h2>
        <p className="muted">Who should be involved? Tick &quot;Final say&quot; for anyone who approves creative.</p>
        {contacts.map((c) => (
          <div key={c.id} className="flex flex-col gap-2 rounded-md border border-stone-200 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span><span className="font-medium">{c.name}</span> <span className="muted">{c.email}</span></span>
            <span className="flex items-center gap-3">
              <select name={`contact:${c.id}`} defaultValue="include" className="input w-auto">
                <option value="include">Include</option><option value="skip">Don&apos;t include this time</option><option value="remove">Remove (no longer here)</option>
              </select>
              <label className="flex items-center gap-1"><input type="checkbox" name={`finalSay:${c.id}`} defaultChecked={c.decisionMaker} />Final say</label>
            </span>
          </div>
        ))}
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-4">
            <input name={`newName${i}`} placeholder="Add a name" className="input" />
            <input name={`newEmail${i}`} type="email" placeholder="Email" className="input" />
            <input name={`newTitle${i}`} placeholder="Title" className="input" />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={`newFinalSay${i}`} />Final say</label>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">4. Files</h2>
        <div><label className="label">Script (if you already have one)</label><input type="file" name="script" className="text-sm" /></div>
        <div><label className="label">Logos for this project</label><input type="file" name="logos" multiple className="text-sm" /></div>
        <div><label className="label">Other assets</label><input type="file" name="assets" multiple className="text-sm" /></div>
        <div><label className="label">Anything else we should know?</label><textarea name="otherNotes" rows={3} className="input" /></div>
      </section>

      <button className="btn">Send to RedCube</button>
    </form>
  );
}
