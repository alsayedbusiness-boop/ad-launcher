"use client";
import clsx from "clsx";
import { Check, CircleAlert, Loader2, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";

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
  const [loading, setLoading] = useState(Boolean(url));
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
const Messages = createContext<Toast[]>([]);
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
      <Messages.Provider value={list}>
        {children}
        <NoticeList />
      </Messages.Provider>
    </ToastCtx.Provider>
  );
}

function NoticeList() {
  const list = useContext(Messages);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-center gap-2">
      {list.map(t => (
        <div key={t.id} className={cx("flex max-w-sm animate-pop items-center gap-2 rounded-lg px-4 py-3 text-sm text-white shadow-lift", t.kind === "ok" ? "bg-solid" : "bg-red-800 dark:bg-red-950")}>
          {t.kind === "ok" ? <Check size={18} className="shrink-0" /> : <CircleAlert size={18} className="shrink-0" />}{t.text}
        </div>
      ))}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; size?: "sm" | "md"; loading?: boolean };
const buttons = { primary: "btn-primary", secondary: "btn-secondary", ghost: "btn-ghost", danger: "btn-danger", dark: "btn-dark" };
export function Button({ variant = "secondary", size = "md", loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button type="button" {...p} disabled={disabled || loading} aria-busy={loading}
      className={cx("btn", buttons[variant], size === "sm" && "btn-sm", className)}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export const inputCls = "field";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(inputCls, "min-h-20 resize-y leading-relaxed", p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, p.className)} />;

export function Label({ children, hint, htmlFor }: { children: React.ReactNode; hint?: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
      <label htmlFor={htmlFor} className="text-[0.8125rem] font-medium text-slate-800">{children}</label>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </div>
  );
}

export function Card({ title, actions, children, className, pad = true, icon }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean; icon?: React.ReactNode }) {
  return (
    <section className={cx("panel", className)}>
      {(title || actions) && (
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-2.5 sm:px-5">
          <h2 className="flex items-center gap-2 text-[0.9375rem] font-semibold tracking-[-0.025em]">
            {icon && <span className="shrink-0 text-slate-500">{icon}</span>}{title}
          </h2>
          {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx("panel-body", pad && "p-4 sm:p-5")}>{children}</div>
    </section>
  );
}

const badgeColors: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  scheduled: "bg-amber-50 text-amber-800",
  launching: "bg-brand-50 text-brand-700",
  done: "bg-emerald-50 text-emerald-700",
  partial: "bg-orange-50 text-orange-700",
  failed: "bg-red-50 text-red-700",
  error: "bg-red-50 text-red-700",
  ACTIVE: "bg-emerald-50 text-emerald-700",
};
export function Badge({ children, tone }: { children: React.ReactNode; tone?: string }) {
  return (
    <span className={cx("inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-current/10 ring-inset", badgeColors[tone || String(children)] || badgeColors.draft)}>
      {children}
    </span>
  );
}

export function Toggle({ checked, onChange, label, name }: { checked: boolean; onChange: (v: boolean) => void; label?: React.ReactNode; name?: string }) {
  return (
    <button type="button" role="switch" aria-label={name} aria-checked={checked} onClick={() => onChange(!checked)}
      className="mobile-action inline-flex min-h-8 items-center gap-2.5 text-left text-sm text-slate-700">
      <span className={cx("flex h-5 w-8 shrink-0 items-center rounded-full p-[3px] transition-colors", checked ? "bg-action" : "bg-slate-400")}>
        <span className={cx("size-3.5 rounded-full bg-white transition-transform", checked && "translate-x-3")} />
      </span>
      {label}
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode; ariaLabel?: string }[] }) {
  return (
    <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-xl bg-slate-100 p-[3px]">
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={value === o.value}
          aria-label={o.ariaLabel}
          onClick={() => onChange(o.value)}
          className={cx("segment flex min-h-8 flex-1 items-center justify-center rounded-md px-2.5 py-1 text-xs font-medium sm:flex-auto", value === o.value ? "bg-surface text-ink shadow-soft ring-1 ring-slate-200" : "text-slate-600 hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean | "xl" }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className={cx("fixed inset-0 m-auto w-[calc(100%-1.5rem)] overflow-visible rounded-2xl bg-surface shadow-lift ring-1 ring-slate-300/50", wide === "xl" ? "max-w-6xl" : wide ? "max-w-3xl" : "max-w-lg")}>
      <div className="flex max-h-[94dvh] flex-col overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 py-2 pl-4 pr-2 sm:pl-6">
          <h2 id={titleId} className="line-clamp-2 text-lg font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={20} /></button>
        </header>
        <div className="scroll-thin flex-1 overflow-y-auto overscroll-contain p-4 sm:px-6 sm:py-5">{children}</div>
        {footer && <footer className="flex max-h-[36dvh] shrink-0 flex-wrap items-center justify-end gap-2 overflow-auto border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6">{footer}</footer>}
      </div>
      <NoticeList />
    </dialog>
  );
}

export const Spinner = ({ className }: { className?: string }) => <span role="status" className="inline-flex"><Loader2 className={cx("h-5 w-5 animate-spin text-brand-600", className)} /><span className="sr-only">Loading</span></span>;

export function Empty({ icon, title, children }: { icon?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-5 py-14 text-center sm:py-16">
      {icon && <div className="mb-2 text-slate-500">{icon}</div>}
      <p className="text-[0.9375rem] font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm leading-relaxed text-slate-500">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div>
        <h1 className="text-[1.625rem] font-[640] leading-tight tracking-[-0.04em] sm:text-[1.875rem]">{title}</h1>
        {subtitle && <div className="mt-1 max-w-prose text-sm text-slate-500">{subtitle}</div>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
    </header>
  );
}

export function Stat({ label, value, icon, tone, sub }: { label: string; value: React.ReactNode; icon?: React.ReactNode; tone?: string; sub?: React.ReactNode }) {
  return (
    <div className="px-4 py-4 sm:px-5 sm:py-5 xl:px-6">
      <div className="flex items-center gap-2 text-[0.8125rem] font-medium text-slate-600 [&>svg]:shrink-0 [&>svg]:text-slate-500">
        {icon}{label}
      </div>
      <p className={cx("mt-2 text-2xl font-[580] leading-tight tracking-[-0.045em] sm:text-[2rem]", tone === "rose" && "text-red-600")}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export const ErrorBox = ({ children }: { children: React.ReactNode }) =>
  children ? <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{children}</div> : null;

export const fmtMoney = (v: number, cur = "") => `${cur ? cur + " " : ""}${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtNum = (v: number, d = 0) => v.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
export const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Not set");
export const adsManagerUrl = (account: string, adIds?: string[]) =>
  `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${account.replace("act_", "")}${adIds?.length ? `&selected_ad_ids=${adIds.join(",")}` : ""}`;
