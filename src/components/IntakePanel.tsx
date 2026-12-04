import { desc, eq } from "drizzle-orm";
import { db, clientContacts, secureLinks, intakeSubmissions, type ProjectDetails } from "@/db";
import { createIntakeLinks, revokeLink, saveIntakeSetup } from "@/app/(app)/projects/intake-actions";

type Submission = { from?: { name?: string }; concept?: string; conceptNotes?: string; dates?: string[]; team?: { name: string; email: string; finalSay: boolean }[]; files?: { kind: string; name: string }[]; otherNotes?: string };

export async function IntakePanel({ projectId, clientId, details, canEdit, canSend }: { projectId: string; clientId: string | null; details: ProjectDetails; canEdit: boolean; canSend: boolean }) {
  const [contacts, links, subs] = await Promise.all([
    clientId ? db.select().from(clientContacts).where(eq(clientContacts.clientId, clientId)) : Promise.resolve([]),
    db.select().from(secureLinks).where(eq(secureLinks.projectId, projectId)).orderBy(desc(secureLinks.createdAt)),
    db.select().from(intakeSubmissions).where(eq(intakeSubmissions.projectId, projectId)).orderBy(desc(intakeSubmissions.createdAt)),
  ]);
  const concepts = details.concepts ?? [];
  const intakeLinks = links.filter((l) => l.purpose === "intake");
  return (
    <section className="card space-y-5">
      <div><h2 className="h2">Client concepts and intake form</h2><p className="muted">Enter the top 3 concepts and the open shoot dates, then create a private link for each client contact. (Phase 3 adds the recorded brainstorm that writes the concepts for you, and Google Calendar will fill the dates.)</p></div>
      {canEdit && (
        <form action={saveIntakeSetup.bind(null, projectId)} className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="grid gap-2 md:grid-cols-3">
              <input name={`title${i}`} defaultValue={concepts[i - 1]?.title ?? ""} placeholder={`Concept ${i} title`} className="input" />
              <input name={`summary${i}`} defaultValue={concepts[i - 1]?.summary ?? ""} placeholder="One or two sentence summary" className="input md:col-span-2" />
            </div>
          ))}
          <div><label className="label">Open shoot dates the client can pick (YYYY-MM-DD, comma separated)</label><input name="availableDates" defaultValue={(details.availableDates ?? []).join(", ")} className="input" /></div>
          <button className="btn-secondary">Save concepts and dates</button>
        </form>
      )}
      {canSend && (
        <form action={createIntakeLinks.bind(null, projectId)} className="space-y-2 border-t pt-4">
          <div className="label">Send the form to</div>
          {contacts.filter((c) => c.active).map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="contactId" value={c.id} defaultChecked={c.decisionMaker} disabled={!c.email} />{c.name} <span className="muted">{c.email ?? "no email"}{c.decisionMaker ? " · final say" : ""}</span></label>
          ))}
          {contacts.length === 0 && <p className="muted">Add client contacts in the Directory first.</p>}
          <button className="btn" disabled={contacts.length === 0}>Create links and draft emails</button>
        </form>
      )}
      {intakeLinks.length > 0 && (
        <div className="border-t pt-4">
          <div className="label">Links sent</div>
          <ul className="divide-y text-sm">{intakeLinks.map((l) => (
            <li key={l.id} className="flex items-center justify-between py-2">
              <span>{l.recipientName} <span className="muted">{l.recipientEmail}</span></span>
              <span className="flex items-center gap-3">
                <span className="chip">{l.revoked ? "Revoked" : l.usedAt ? "Submitted" : l.expiresAt < new Date() ? "Expired" : "Waiting"}</span>
                {canEdit && !l.revoked && <form action={revokeLink.bind(null, projectId, l.id)}><button className="text-red-700 hover:underline">Revoke</button></form>}
              </span>
            </li>
          ))}</ul>
        </div>
      )}
      {subs.map((sub) => {
        const d = sub.data as Submission;
        return (
          <div key={sub.id} className="rounded-md border border-green-200 bg-green-50 p-4 text-sm">
            <div className="font-medium">Intake form from {d.from?.name} · {sub.createdAt.toLocaleString("en-US", { timeZone: "America/New_York" })}</div>
            <div className="mt-2"><span className="font-medium">Concept:</span> {d.concept} {d.conceptNotes && <span className="text-stone-600">({d.conceptNotes})</span>}</div>
            <div><span className="font-medium">Dates that work:</span> {d.dates?.join(", ") || "none picked"}</div>
            <div><span className="font-medium">Client team:</span> {d.team?.map((t) => `${t.name}${t.finalSay ? " (final say)" : ""}`).join(", ")}</div>
            <div><span className="font-medium">Files:</span> {d.files?.map((f) => `${f.name} (${f.kind})`).join(", ") || "none"}</div>
            {d.otherNotes && <div><span className="font-medium">Notes:</span> {d.otherNotes}</div>}
          </div>
        );
      })}
    </section>
  );
}
