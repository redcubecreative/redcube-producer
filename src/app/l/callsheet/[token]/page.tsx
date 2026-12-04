import { findLink } from "@/lib/links";
import { loadCallSheet } from "@/lib/callsheet";
import { CallSheet } from "@/components/CallSheet";

export default async function PublicCallSheet({ params }: PageProps<"/l/callsheet/[token]">) {
  const { token } = await params;
  const link = await findLink(token, "callsheet");
  const data = link ? await loadCallSheet(link.projectId) : null;
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="flex items-center gap-3"><img src="/icon.svg" alt="" className="h-8 w-8" /><span className="font-semibold">RedCube Creative</span></div>
      {data ? <CallSheet data={data} /> : <div className="card"><h1 className="h1">This call sheet link has expired</h1><p className="muted">Ask your RedCube producer for the latest one.</p></div>}
    </main>
  );
}
