"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChartColumn, Files, LayoutDashboard, LogOut, Menu, Moon, Plus, ScanSearch,
  Settings, SlidersHorizontal, Sun, TextAlignStart, Users, X, type LucideIcon,
} from "lucide-react";
import { api, cx, ToastProvider, useToast } from "./ui";

type Destination = { href: string; label: string; icon: LucideIcon };
const groups = [
  { title: "Workspace", items: [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/clients", label: "Clients", icon: Users },
    { href: "/batches", label: "Batches", icon: Files },
    { href: "/copy", label: "Copy library", icon: TextAlignStart },
  ] },
  { title: "Performance", items: [
    { href: "/reports", label: "Reports", icon: ChartColumn },
    { href: "/analysis", label: "Creative analysis", icon: ScanSearch },
    { href: "/automations", label: "Automations", icon: SlidersHorizontal },
  ] },
];

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-[1.0625rem] font-[680] tracking-[-0.04em] text-ink">
      <svg viewBox="0 0 34 32" width="28" height="28" className="text-brand-600" fill="currentColor" aria-hidden="true">
        <path d="M0 29 13 3h8L8 29zm12 0 11-22 4 8-7 14zm12 0 5-10 5 10z" />
      </svg>
      Ad Launcher
    </span>
  );
}

const utility = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-ink lg:min-h-9 pointer-coarse:min-h-11";
export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    sync();
    window.addEventListener("themechange", sync);
    return () => window.removeEventListener("themechange", sync);
  }, []);
  const toggle = () => {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("ad-launcher-theme", theme); } catch {}
    window.dispatchEvent(new Event("themechange"));
  };
  return (
    <button type="button" role="switch" aria-label="Dark mode" aria-checked={dark}
      onClick={toggle} title={dark ? "Use light mode" : "Use dark mode"}
      className={compact ? "grid size-11 place-items-center rounded-lg text-slate-600 hover:bg-slate-100" : utility}>
      <Moon size={18} className="dark:hidden" /><Sun size={18} className="hidden dark:block" />
      {!compact && <>Dark mode<span className="ml-auto flex h-5 w-8 items-center rounded-full bg-slate-400 p-[3px] dark:bg-action">
        <span className="size-3.5 rounded-full bg-white transition-transform dark:translate-x-3" />
      </span></>}
    </button>
  );
}

function Navigation({ close }: { close?: () => void }) {
  const path = usePathname();
  const toast = useToast();
  function item({ href, label, icon: Icon }: Destination) {
    const active = path === href || path.startsWith(href + "/");
    return (
      <Link key={href} href={href} onClick={close} aria-current={active ? "page" : undefined}
        className={cx(utility, active && "bg-surface text-ink! shadow-soft ring-1 ring-slate-200 hover:bg-surface! [&>svg]:text-brand-600")}>
        <Icon size={18} strokeWidth={1.8} />{label}
      </Link>
    );
  }
  return (
    <div className="scroll-thin flex h-full flex-col overflow-y-auto bg-slate-50 px-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="flex min-h-[4.5rem] items-center justify-between pl-2.5">
        <Link href="/" onClick={close} className="flex"><Logo /></Link>
        {close && <button className="grid size-11 place-items-center" aria-label="Close menu" onClick={close}><X size={20} /></button>}
      </div>
      <Link href="/launch" onClick={close} aria-current={path === "/launch" ? "page" : undefined} className="btn btn-primary mx-1 min-h-11 lg:min-h-9">
        <Plus size={18} /> New launch
      </Link>
      <nav className="flex-1 space-y-6 py-6" aria-label="Main">
        {groups.map(({ title, items }) => (
          <section key={title} className="space-y-1">
            <h2 className="mb-2 px-3 text-xs font-semibold tracking-[0.01em] text-slate-500">{title}</h2>
            {items.map(item)}
          </section>
        ))}
      </nav>
      <div className="space-y-1 border-t border-slate-200 pt-3">
        {item({ href: "/settings", label: "Settings", icon: Settings })}
        <ThemeSwitch />
        <button className={utility} onClick={async () => {
          try { await api("/api/auth/logout", { method: "POST" }); location.href = "/login"; }
          catch { toast("Couldn't sign out. Please try again.", "err"); }
        }}><LogOut size={18} /> Sign out</button>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  useEffect(() => {
    close();
    const desktop = matchMedia("(min-width: 64rem)");
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [path]);
  if (path === "/login" || path.startsWith("/share/") || path === "/privacy") {
    return <ToastProvider>{children}</ToastProvider>;
  }
  return (
    <ToastProvider>
      <a className="sr-only z-50 bg-surface p-3 focus:not-sr-only focus:fixed" href="#content">Skip to content</a>
      <header className="sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-slate-200 bg-surface px-2 lg:hidden">
        <button onClick={() => drawer.current?.showModal()} className="grid size-11 place-items-center" aria-label="Open menu" aria-haspopup="dialog"><Menu size={21} /></button>
        <Link className="flex" href="/"><Logo /></Link>
      </header>
      <dialog ref={drawer} aria-label="Navigation" onClick={e => { if (e.target === e.currentTarget) close(); }}
        className="fixed inset-y-0 left-0 m-0 h-dvh w-72 max-w-[90vw] bg-surface">
        <Navigation close={close} />
      </dialog>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 border-r border-slate-200 lg:block"><Navigation /></aside>
      <main id="content" tabIndex={-1} className="min-h-dvh outline-none lg:pl-56">
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:py-8 xl:px-10 2xl:px-12">{children}</div>
      </main>
    </ToastProvider>
  );
}
