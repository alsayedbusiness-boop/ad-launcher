"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarDays, ChevronRight, CircleAlert, Files, Megaphone, PencilLine, Users } from "lucide-react";
import { Badge, Card, Empty, ErrorBox, fmtDate, PageHeader, Select, Spinner, Stat, useApi } from "@/components/ui";

type Batch = {
  id: string; name: string; created_at: string; status: string;
  config?: { clientName?: string }; counts: { done: number; total: number };
};
type Client = { id: string; name: string; ad_account_name?: string; archived: boolean };
type Status = { demo: boolean; meta: { connected: boolean }; google: { connected: boolean } };

export default function Dashboard() {
  const { data: status, error: statusError } = useApi<Status>("/api/status");
  const clients = useApi<{ data: Client[] }>("/api/clients");
  const batches = useApi<{ data: Batch[] }>("/api/batches");
  const [days, setDays] = useState(30);
  const list = batches.data?.data ?? [];
  const active = clients.data?.data.filter(c => !c.archived) ?? [];
  const start = Date.now() - days * 864e5;
  const recent = list.filter(b => Date.parse(b.created_at) >= start);
  const ads = recent.reduce((sum, b) => sum + b.counts.done, 0);
  const missing = status && [!status.meta.connected && "Meta", !status.google.connected && "Google Drive"].filter(Boolean).join(" and ");
  const count = (value: number) => batches.data ? value.toLocaleString() : batches.loading ? <Spinner /> : "N/A";
  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Launch activity across all clients" actions={
        <div className="relative max-sm:w-full">
          <CalendarDays size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <Select aria-label="Batch creation period" value={days} onChange={e => setDays(Number(e.target.value))} className="pl-9">
            {[7, 14, 30, 90].map(n => <option key={n} value={n}>Last {n} days</option>)}
          </Select>
        </div>
      } />
      <ErrorBox>{statusError}</ErrorBox>
      {status?.demo && <p className="mb-6 rounded-lg bg-slate-50 px-3.5 py-2.5 text-[0.8125rem] leading-relaxed text-slate-600"><strong className="mr-2.5 font-semibold text-ink">Demo mode</strong>Meta and Google Drive are simulated. No ads will go live.</p>}
      {missing && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert size={18} /><span className="flex-1">Connect {missing} before launching ads.</span>
          <Link href="/settings" className="font-medium underline">Open settings</Link>
        </div>
      )}
      <div className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4 [&>div]:bg-surface">
        <Stat label="Ads launched" value={count(ads)} icon={<Megaphone size={17} />} />
        <Stat label="Batches" value={count(recent.length)} icon={<Files size={17} />} />
        <Stat label="Drafts" value={count(recent.filter(b => b.status === "draft").length)} icon={<PencilLine size={17} />} />
        <Stat label="Active clients" value={clients.data ? active.length : clients.loading ? <Spinner /> : "N/A"} icon={<Users size={17} />} />
      </div>
      {list.length === 200 && <p className="mb-4 text-xs text-slate-500">Activity is based on the 200 most recent batches.</p>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.85fr)_minmax(19rem,1fr)]">
        <Card title="Recent batches" actions={<Link href="/batches" className="flex items-center gap-1 text-[0.8125rem] font-medium text-slate-600 hover:text-brand-600">View all <ArrowRight size={15} /></Link>} pad={false}>
          {batches.error ? <ErrorBox>{batches.error}</ErrorBox> : batches.loading ? <div className="p-6"><Spinner /></div> : !recent.length ? (
            <Empty title={list.length ? "No batches in this period" : "No batches yet"} icon={<BatchArt />}>
              {list.length ? "Select a longer period or view all batches." : "Your drafts, scheduled batches and launch results will appear here."}
            </Empty>
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-b-2xl">
              {recent.slice(0, 8).map(b => (
                <li key={b.id}>
                  <Link href={["draft", "scheduled"].includes(b.status) ? `/launch?batch=${b.id}` : `/batches/${b.id}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-4 hover:bg-slate-50 focus-visible:-outline-offset-2 sm:flex sm:gap-4 sm:px-5">
                    <div className="col-span-2 flex-1">
                      <p className="line-clamp-2 text-sm font-[550] group-hover:text-brand-600" title={b.name}>{b.name}</p>
                      <p className="mt-1 text-xs text-slate-500">{b.config?.clientName || "No client"} · {fmtDate(b.created_at)}</p>
                    </div>
                    <span className="shrink-0 text-[0.8125rem] text-slate-500">{b.counts.done}/{b.counts.total} ads</span>
                    <Badge tone={b.status}>{b.status}</Badge>
                    <ChevronRight className="hidden text-slate-400 sm:block" size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Launch by client" actions={<Link href="/clients" className="text-[0.8125rem] font-medium text-slate-600 hover:text-brand-600">Manage</Link>} pad={false}>
          {clients.error ? <ErrorBox>{clients.error}</ErrorBox> : clients.loading ? <div className="p-6"><Spinner /></div> : !active.length ? (
            <Empty title="No active clients" icon={<Users size={30} />}>
              <p>Save an ad account, Page and Drive folder to reuse them on each launch.</p>
              <Link href="/clients" className="btn btn-secondary mt-4">Set up clients <ArrowRight size={15} /></Link>
            </Empty>
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-b-2xl">
              {active.map(c => (
                <li key={c.id}>
                  <Link href={`/launch?client=${c.id}`} className="group flex items-center gap-3 px-4 py-4 text-sm hover:bg-slate-50 focus-visible:-outline-offset-2 sm:px-5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 ring-inset">
                      {c.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                    </span>
                    <span className="flex-1"><span className="block font-[550] group-hover:text-brand-600">{c.name}</span><span className="mt-0.5 block text-xs text-slate-500">{c.ad_account_name || "No ad account"}</span></span>
                    <ArrowRight size={16} className="text-slate-400 group-hover:text-brand-600" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function BatchArt() {
  return (
    <svg viewBox="0 0 96 76" width="96" height="76" aria-hidden="true" fill="var(--color-surface)" strokeWidth="1.5" stroke="var(--color-brand-400)">
      <rect x="14" y="12" width="46" height="53" rx="4" transform="rotate(-12 37 38)" fill="var(--color-brand-50)" />
      <rect x="35" y="13" width="47" height="54" rx="4" transform="rotate(10 59 40)" fill="var(--color-brand-100)" />
      <rect x="25" y="8" width="46" height="57" rx="4" />
      <rect x="31" y="15" width="34" height="26" rx="2" fill="var(--color-brand-50)" stroke="none" />
      <circle cx="55" cy="23" r="4" stroke="none" fill="var(--color-brand-400)" />
      <path d="m31 39 12-14 10 11 6-5 6 8v2H31z" fill="var(--color-brand-500)" stroke="none" />
      <path d="M32 49h32m-32 7h20" strokeLinecap="round" />
    </svg>
  );
}
