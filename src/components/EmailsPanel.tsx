import { desc, eq } from "drizzle-orm";
import { db, messages } from "@/db";
import { markMessage } from "@/app/(app)/projects/intake-actions";
import { CopyButton } from "./CopyButton";

export async function EmailsPanel({ projectId, canSend }: { projectId: string; canSend: boolean }) {
  const list = await db.select().from(messages).where(eq(messages.projectId, projectId)).orderBy(desc(messages.createdAt));
  return (
    <section className="space-y-3">
      <p className="muted">Every email the app writes lands here. Until Gmail is connected, copy each one into your email and mark it sent. Scheduled reminders show their send date.</p>
      {list.map((m) => (
        <div key={m.id} className="card space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><span className="font-medium">{m.subject}</span><div className="muted">To: {m.toEmails.join(", ")}</div></div>
            <span className="flex items-center gap-2">
              <span className="chip">{m.status === "scheduled" && m.scheduledFor ? `Scheduled ${m.scheduledFor.toLocaleDateString("en-US")}` : m.status}</span>
              <CopyButton text={`To: ${m.toEmails.join(", ")}\nSubject: ${m.subject}\n\n${m.body}`} />
              {canSend && m.status !== "sent" && <form action={markMessage.bind(null, projectId, m.id, "sent")}><button className="btn-secondary">Mark sent</button></form>}
            </span>
          </div>
          <pre className="whitespace-pre-wrap rounded bg-stone-50 p-3 font-sans text-sm text-stone-700">{m.body}</pre>
        </div>
      ))}
      {list.length === 0 && <p className="muted">No emails yet.</p>}
    </section>
  );
}
