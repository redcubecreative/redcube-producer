import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { logout } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const nav = [
    { href: "/", label: "Dashboard" },
    { href: "/projects/new", label: "Begin Project", show: user.permissions.has("edit_project") },
    { href: "/directory", label: "Directory" },
    { href: "/team", label: "Team and access", show: user.permissions.has("manage_team") },
    { href: "/settings", label: "Project types", show: user.permissions.has("manage_settings") },
  ].filter((n) => n.show !== false);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-stone-200 bg-white md:w-60 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 px-5 py-4">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <span className="font-semibold">RedCube Producer</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-stone-700 hover:bg-stone-100">{n.label}</Link>
          ))}
        </nav>
        <div className="hidden px-5 py-4 text-sm md:block">
          <div className="font-medium">{user.name}</div>
          <div className="muted">{user.title}{user.isOutside ? " · outside" : ""}</div>
          <form action={logout}><button className="mt-2 text-sm text-red-700 hover:underline">Sign out</button></form>
        </div>
      </aside>
      <main className="flex-1 p-5 md:p-8">{children}</main>
    </div>
  );
}
