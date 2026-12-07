"use server";
import { redirect } from "next/navigation";
import { db, companies } from "@/db";
import { createCompany } from "@/lib/bootstrap";
import { createSession } from "@/lib/session";

export type SetupState = { error: string; values: Record<string, string> } | null;

export async function setupWorkspace(_prev: SetupState, fd: FormData): Promise<SetupState> {
  const fail = (error: string): SetupState => ({ error, values: Object.fromEntries(["company", "name", "title", "email"].map((k) => [k, String(fd.get(k) ?? "")])) });
  if ((await db.select({ id: companies.id }).from(companies).limit(1)).length) return fail("This workspace is already set up. Sign in instead.");
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const password = String(fd.get("password") ?? "");
  if (!s("company") || !s("name") || !s("email")) return fail("Fill in every field.");
  if (password.length < 10) return fail("Use a password of at least 10 characters.");
  if (process.env.SETUP_CODE && s("code") !== process.env.SETUP_CODE) return fail("That setup code is wrong.");
  const { admin } = await createCompany({ companyName: s("company"), admin: { name: s("name"), title: s("title"), email: s("email"), password } });
  await createSession(admin.id);
  redirect("/team");
}
