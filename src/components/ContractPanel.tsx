import type { contracts } from "@/db/schema";
import { confirmContract, readContractWithClaude, uploadContract } from "@/app/(app)/projects/contract-actions";

type Contract = typeof contracts.$inferSelect;

export function ContractPanel({ projectId, list, canEdit, aiReady, defaults }: {
  projectId: string; list: Contract[]; canEdit: boolean; aiReady: boolean;
  defaults: { includedRevisions: number; dueDate: string | null; firstShootDate: string | null; deliverables: string[]; ndaRequired: boolean; overnight: boolean };
}) {
  const c = list.at(-1);
  if (!c) {
    return (
      <section className="card">
        <h2 className="h2">Contract</h2>
        <p className="muted mb-3">No signed contract yet. Upload the PDF to set deliverables, revisions and dates from it.</p>
        {canEdit && <form action={uploadContract.bind(null, projectId)} className="flex items-center gap-3"><input type="file" name="contract" accept="application/pdf" required className="text-sm" /><button className="btn-secondary">Upload</button></form>}
      </section>
    );
  }
  const t = c.extractedTerms ?? {};
  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="h2">Contract</h2>
          <p className="muted">{c.fileName} · {c.confirmedAt ? `confirmed ${c.confirmedAt.toLocaleDateString("en-US")}` : c.extractedTerms ? "Claude read it. Check the terms below and confirm." : "Not read yet"}</p>
        </div>
        {canEdit && !c.confirmedAt && (
          aiReady
            ? <form action={readContractWithClaude.bind(null, projectId, c.id)}><button className="btn">{c.extractedTerms ? "Read again with Claude" : "Read terms with Claude"}</button></form>
            : <span className="muted">Claude isn&apos;t connected yet, so enter the terms by hand.</span>
        )}
      </div>
      {canEdit && (
        <form action={confirmContract.bind(null, projectId, c.id)} className="grid gap-3 md:grid-cols-2">
          <div><label className="label">Included client revision rounds</label><input name="includedRevisions" type="number" min={0} defaultValue={t.includedRevisions ?? defaults.includedRevisions} className="input" /></div>
          <div><label className="label">Final delivery due</label><input name="dueDate" type="date" defaultValue={t.dueDate ?? defaults.dueDate ?? ""} className="input" /></div>
          <div><label className="label">Shoot dates (YYYY-MM-DD, comma separated)</label><input name="shootDates" defaultValue={(t.shootDates?.length ? t.shootDates : defaults.firstShootDate ? [defaults.firstShootDate] : []).join(", ")} className="input" /></div>
          <div><label className="label">Total price</label><input name="totalPrice" defaultValue={t.totalPrice ?? ""} className="input" /></div>
          <div className="md:col-span-2"><label className="label">Deliverables (one per line)</label><textarea name="deliverables" rows={3} defaultValue={(t.deliverables?.map((d) => d.spec ? `${d.name} (${d.spec})` : d.name) ?? defaults.deliverables).join("\n")} className="input" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="ndaRequired" defaultChecked={t.ndaRequired ?? defaults.ndaRequired} />NDA required</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="overnight" defaultChecked={t.overnight ?? defaults.overnight} />Overnight travel and lodging</label>
          <div className="md:col-span-2"><label className="label">Other terms to enforce</label><textarea name="notes" rows={2} defaultValue={t.notes ?? ""} className="input" /></div>
          <div className="md:col-span-2"><button className="btn-secondary">{c.confirmedAt ? "Update terms" : "Confirm terms and update the timeline"}</button></div>
        </form>
      )}
    </section>
  );
}
