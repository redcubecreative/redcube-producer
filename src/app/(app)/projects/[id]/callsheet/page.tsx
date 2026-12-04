import Link from "next/link";
import { requireProject } from "@/lib/auth";
import { loadCallSheet } from "@/lib/callsheet";
import { CallSheet } from "@/components/CallSheet";
import { sendCallSheet } from "../../callsheet-actions";

export default async function CallSheetPage({ params }: PageProps<"/projects/[id]/callsheet">) {
  const { id } = await params;
  const { perms } = await requireProject(id);
  const data = (await loadCallSheet(id))!;
  const allOk = data.gates.every((g) => g.ok);
  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <Link href={`/projects/${id}`} className="muted hover:underline">← {data.project.name}</Link>
        <h1 className="h1 mt-1">Call sheet</h1>
      </div>
      <section className="card print:hidden">
        <h2 className="h2 mb-2">Ready to send?</h2>
        <ul className="space-y-1 text-sm">{data.gates.map((g) => <li key={g.label} className={g.ok ? "text-green-700" : "text-stone-500"}>{g.ok ? "✓" : "○"} {g.label}</li>)}</ul>
        {(perms.has("edit_project") || perms.has("send_client_emails")) && (
          <form action={sendCallSheet.bind(null, id)} className="mt-3 flex flex-wrap items-center gap-3">
            {!allOk && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="override" />Send anyway</label>}
            <button className="btn">Send call sheet and schedule reminders (21, 10, 3 days out)</button>
          </form>
        )}
      </section>
      <CallSheet data={data} />
    </div>
  );
}
