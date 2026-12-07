import { redirect } from "next/navigation";
import { db, companies } from "@/db";
import { LoginForm } from "./form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (!(await db.select({ id: companies.id }).from(companies).limit(1)).length) redirect("/setup");
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <img src="/icon.svg" alt="" className="h-10 w-10" />
          <div><h1 className="text-xl font-semibold">RedCube Producer</h1><p className="muted">Sign in to your team workspace</p></div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
