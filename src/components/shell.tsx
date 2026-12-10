"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Bolt, FolderKanban, LayoutDashboard, LogOut, Menu, Rocket, Settings, Type, Users, X, Brain } from "lucide-react";
import { cx, ToastProvider, api } from "./ui";

const SECTIONS = [
  { label: "Launch", items: [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/launch", label: "New launch", icon: Rocket },
    { href: "/batches", label: "Batches", icon: FolderKanban },
  ] },
  { label: "Optimize", items: [
    { href: "/reports", label: "Reports", icon: BarChart3 },
    { href: "/analysis", label: "Creative analysis", icon: Brain },
    { href: "/automations", label: "Automations", icon: Bolt },
  ] },
  { label: "Workspace", items: [
    { href: "/clients", label: "Clients", icon: Users },
    { href: "/copy", label: "Copy library", icon: Type },
    { href: "/settings", label: "Settings", icon: Settings },
  ] },
];

export const SIDEBAR_W = "lg:pl-64";

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<any>(null);
  const bare = path.startsWith("/login") || path.startsWith("/share") || path.startsWith("/privacy");
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { if (!bare) api("/api/status").then(setStatus).catch(() => {}); }, [bare, path]);
  if (bare) return <ToastProvider>{children}</ToastProvider>;
  return (
    <ToastProvider>
      {/* mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-ink px-4 py-3 text-white lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Menu"><Menu className="h-5 w-5" /></button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cx(
        "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink text-slate-300 transition-transform lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(400px_180px_at_0%_0%,rgb(109_94_252/0.35),transparent_70%)]" />
        <div className="relative flex items-center justify-between px-5 pb-6 pt-6">
          <Logo />
          <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10 lg:hidden" aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative px-3">
          <Link href="/launch" className="mb-6 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgb(109_94_252/0.8)] transition hover:brightness-110">
            <Rocket className="h-4 w-4" /> Launch ads
          </Link>
        </div>
        <nav className="scroll-thin relative flex-1 space-y-6 overflow-y-auto px-3">
          {SECTIONS.map((s) => (
            <div key={s.label}>
              <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">{s.label}</p>
              <div className="space-y-0.5">
                {s.items.map(({ href, label, icon: Icon }) => {
                  const active = href === "/" ? path === "/" : path.startsWith(href);
                  return (
                    <Link key={href} href={href} className={cx(
                      "group flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition",
                      active ? "bg-white/[0.08] text-white ring-1 ring-white/10" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100",
                    )}>
                      <Icon className={cx("h-[18px] w-[18px]", active ? "text-brand-400" : "text-slate-500 group-hover:text-slate-300")} />
                      {label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="relative m-3 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
          <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">Connections</p>
          <Conn ok={status?.meta?.connected} label="Meta" />
          <Conn ok={status?.google?.connected} label="Google Drive" />
          <button
            onClick={async () => { await api("/api/auth/logout", { method: "POST" }); location.href = "/login"; }}
            className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </aside>
      <main className={cx("min-h-screen", SIDEBAR_W)}>
        <div className="mx-auto max-w-[1600px] px-5 py-7 lg:px-10 lg:py-9">{children}</div>
      </main>
    </ToastProvider>
  );
}

function Conn({ ok, label }: { ok?: boolean; label: string }) {
  return (
    <Link href="/settings" className="flex items-center justify-between rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/5">
      {label}
      <span className={cx("flex items-center gap-1.5 text-[11px]", ok ? "text-emerald-400" : "text-amber-400")}>
        <span className={cx("h-1.5 w-1.5 rounded-full", ok ? "bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400" : "bg-amber-400")} />
        {ok ? "Connected" : "Set up"}
      </span>
    </Link>
  );
}

export function Logo({ dark }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-brand-400 via-brand-600 to-violet-700 shadow-[0_4px_14px_-2px_rgb(109_94_252/0.7)]">
        <Rocket className="h-4 w-4 text-white" />
      </div>
      <span className={cx("text-[15px] font-semibold tracking-tight", dark ? "text-ink" : "text-white")}>Ad Launcher</span>
    </div>
  );
}
