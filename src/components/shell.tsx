"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Bolt, FolderKanban, Home, LogOut, Rocket, Settings, Users, Type } from "lucide-react";
import { cx, ToastProvider, api } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/launch", label: "Launch", icon: Rocket },
  { href: "/batches", label: "Batches", icon: FolderKanban },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/automations", label: "Automations", icon: Bolt },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/copy", label: "Copy library", icon: Type },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const bare = path.startsWith("/login") || path.startsWith("/share");
  if (bare) return <ToastProvider>{children}</ToastProvider>;
  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
          <div className="flex items-center gap-2 px-5 py-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white"><Rocket className="h-4 w-4" /></div>
            <span className="text-[15px] font-bold tracking-tight">Ad Launcher</span>
          </div>
          <nav className="flex flex-1 flex-col gap-0.5 px-3">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? path === "/" : path.startsWith(href);
              return (
                <Link key={href} href={href} className={cx("flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition", active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
                  <Icon className="h-4 w-4" /> {label}
                </Link>
              );
            })}
          </nav>
          <button
            onClick={async () => { await api("/api/auth/logout", { method: "POST" }); location.href = "/login"; }}
            className="m-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </aside>
        <main className="min-w-0 flex-1 px-6 py-6 lg:px-8">{children}</main>
      </div>
    </ToastProvider>
  );
}
