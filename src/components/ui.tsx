"use client";
import clsx from "clsx";
import { Loader2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

export const cx = clsx;

// Remember a choice in this browser.
export function useStored<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {} }, [key]);
  const set = (x: T) => { setV(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} };
  return [v, set] as const;
}

// ---------- fetch helper ----------
export async function api<T = any>(url: string, init?: Omit<RequestInit, "body"> & { body?: any }): Promise<T> {
  const body = init?.body && typeof init.body !== "string" ? JSON.stringify(init.body) : init?.body;
  const res = await fetch(url, { ...init, body, headers: { "Content-Type": "application/json", ...(init?.headers || {}) }, cache: "no-store" });
  const j = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined" && !location.pathname.startsWith("/login")) location.href = "/login";
  if (!res.ok) throw new Error(j.error || `Request failed (${res.status})`);
  return j as T;
}

export function useApi<T = any>(url: string | null, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setError(null);
    try { setData(await api<T>(url)); } catch (e: any) { setError(e.message); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}

// ---------- toasts ----------
type Toast = { id: number; text: string; kind: "ok" | "err" };
const ToastCtx = createContext<(text: string, kind?: "ok" | "err") => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, kind }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === "err" ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2">
        {list.map((t) => (
          <div key={t.id} className={cx("flex max-w-sm animate-pop items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lift", t.kind === "ok" ? "bg-ink text-white" : "bg-red-600 text-white")}><span className={cx("h-2 w-2 shrink-0 rounded-full", t.kind === "ok" ? "bg-emerald-400" : "bg-white")} />{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- primitives ----------
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; size?: "sm" | "md"; loading?: boolean };
export function Button({ variant = "secondary", size = "md", loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
        size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-[0_1px_0_rgb(255_255_255/0.25)_inset,0_6px_16px_-6px_rgb(91_70_240/0.6)] hover:from-brand-500 hover:to-brand-700",
        variant === "dark" && "bg-ink text-white shadow-soft hover:bg-slate-800",
        variant === "secondary" && "bg-white text-slate-700 shadow-soft ring-1 ring-slate-200/80 hover:bg-slate-50 hover:text-slate-900",
        variant === "ghost" && "text-slate-500 hover:bg-slate-900/5 hover:text-slate-900",
        variant === "danger" && "bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50",
        className,
      )}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export const inputCls =
  "w-full rounded-xl border-0 bg-white px-3.5 py-2.5 text-sm shadow-[0_1px_2px_rgb(16_24_40/0.04)] ring-1 ring-slate-200 outline-none transition placeholder:text-slate-400 hover:ring-slate-300 focus:ring-2 focus:ring-brand-500";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(inputCls, "min-h-[76px] resize-y leading-relaxed", p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, "cursor-pointer pr-8", p.className)} />;

export function Label({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <span className="text-[12px] font-medium text-slate-700">{children}</span>
      {hint && <span className="truncate text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

export function Card({ title, actions, children, className, pad = true, icon }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean; icon?: React.ReactNode }) {
  return (
    <section className={cx("rounded-2xl bg-white shadow-soft ring-1 ring-slate-200/70", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold tracking-tight text-slate-900">
            {icon && <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600">{icon}</span>}
            {title}
          </h2>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </header>
      )}
      <div className={pad ? "p-5" : ""}>{children}</div>
    </section>
  );
}

const badgeColors: Record<string, [string, string]> = {
  draft: ["bg-slate-100 text-slate-600", "bg-slate-400"],
  scheduled: ["bg-amber-50 text-amber-700 ring-1 ring-amber-200/60", "bg-amber-500"],
  launching: ["bg-brand-50 text-brand-700 ring-1 ring-brand-200/60", "bg-brand-500 animate-pulse"],
  done: ["bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60", "bg-emerald-500"],
  partial: ["bg-orange-50 text-orange-700 ring-1 ring-orange-200/60", "bg-orange-500"],
  failed: ["bg-red-50 text-red-700 ring-1 ring-red-200/60", "bg-red-500"],
  error: ["bg-red-50 text-red-700 ring-1 ring-red-200/60", "bg-red-500"],
  pending: ["bg-slate-100 text-slate-600", "bg-slate-400"],
  ACTIVE: ["bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60", "bg-emerald-500"],
  PAUSED: ["bg-slate-100 text-slate-600", "bg-slate-400"],
};
export function Badge({ children, tone }: { children: React.ReactNode; tone?: string }) {
  const [c, dot] = badgeColors[tone || String(children)] || badgeColors.draft;
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize", c)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", dot)} />
      {children}
    </span>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: React.ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2.5 text-sm text-slate-700">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cx("relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors", checked ? "bg-brand-600" : "bg-slate-200")}>
        <span className={cx("absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-sm transition-all", checked ? "left-[19px]" : "left-[3px]")} />
      </button>
      {label}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[] }) {
  return (
    <div className="inline-flex rounded-xl bg-slate-100 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={cx("rounded-lg px-3 py-1.5 text-xs font-medium transition", value === o.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}>{o.label}</button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean | "xl" }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx("flex max-h-[92vh] w-full animate-pop flex-col overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-black/5", wide === "xl" ? "max-w-6xl" : wide ? "max-w-3xl" : "max-w-lg")}>
        <header className="flex items-center justify-between px-6 pb-2 pt-5">
          <h3 className="text-[17px] font-semibold tracking-tight">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><X className="h-5 w-5" /></button>
        </header>
        <div className="scroll-thin flex-1 overflow-y-auto px-6 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">{footer}</footer>}
      </div>
    </div>
  );
}

export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cx("h-5 w-5 animate-spin text-brand-500", className)} />;

export function Empty({ icon, title, children }: { icon?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {icon && <div className="mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-sky-50 text-brand-500 ring-1 ring-brand-100">{icon}</div>}
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {children && <div className="max-w-sm text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

const statTones: Record<string, string> = {
  brand: "from-brand-500 to-violet-500", green: "from-emerald-500 to-teal-500", amber: "from-amber-500 to-orange-500",
  sky: "from-sky-500 to-cyan-500", rose: "from-rose-500 to-pink-500", slate: "from-slate-600 to-slate-800",
};
export function Stat({ label, value, icon, tone = "brand", sub }: { label: string; value: React.ReactNode; icon?: React.ReactNode; tone?: keyof typeof statTones | string; sub?: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-soft ring-1 ring-slate-200/70">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-slate-500">{label}</p>
          <p className="tabular mt-2 truncate text-[26px] font-semibold leading-none tracking-tight">{value}</p>
          {sub && <p className="mt-2 text-xs text-slate-500">{sub}</p>}
        </div>
        {icon && <div className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm", statTones[tone] || statTones.brand)}>{icon}</div>}
      </div>
    </div>
  );
}

export const ErrorBox = ({ children }: { children: React.ReactNode }) =>
  children ? <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-200/70">{children}</div> : null;

export const fmtMoney = (v: number, cur = "") => `${cur ? cur + " " : ""}${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtNum = (v: number, d = 0) => v.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
export const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—");
export const adsManagerUrl = (account: string, adIds?: string[]) =>
  `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${account.replace("act_", "")}${adIds?.length ? `&selected_ad_ids=${adIds.join(",")}` : ""}`;
