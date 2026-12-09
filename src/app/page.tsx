"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, FolderKanban, Megaphone, Rocket, Users } from "lucide-react";
import { Badge, Button, Card, Empty, fmtDate, PageHeader, Spinner, Stat, useApi } from "@/components/ui";

export default function Dashboard() {
  const status = useApi<any>("/api/status");
  const clients = useApi<{ data: any[] }>("/api/clients");
  const batches = useApi<{ data: any[] }>("/api/batches");
  const list = batches.data?.data || [];
  const month = list.filter((b) => Date.now() - new Date(b.created_at).getTime() < 30 * 864e5);
  const adsMonth = month.reduce((s, b) => s + (b.counts?.done || 0), 0);
  const s = status.data;
  return (
    <div>
      <PageHeader title={greeting()} subtitle="Here's what's happening across your clients" actions={<Link href="/launch"><Button variant="primary"><Rocket className="h-4 w-4" /> New launch</Button></Link>} />
      {s && (!s.meta.connected || !s.google.connected) && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200/70">
          <AlertTriangle className="h-5 w-5" />
          <span className="flex-1">{!s.meta.connected && "Meta is not connected. "}{!s.google.connected && "Google Drive is not connected."}</span>
          <Link href="/settings" className="font-semibold underline">Open settings</Link>
        </div>
      )}
      {s?.demo && <div className="mb-6 rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-700 ring-1 ring-brand-100">Demo mode: Meta and Google Drive are simulated. Nothing is sent to real ad accounts.</div>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Ads launched · 30 days" value={adsMonth} icon={<Megaphone className="h-5 w-5" />} tone="brand" />
        <Stat label="Batches · 30 days" value={month.length} icon={<FolderKanban className="h-5 w-5" />} tone="sky" />
        <Stat label="Active clients" value={clients.data?.data.filter((c) => !c.archived).length ?? "–"} icon={<Users className="h-5 w-5" />} tone="green" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card title="Recent batches" actions={<Link href="/batches" className="text-xs font-semibold text-brand-600">View all</Link>} pad={false}>
          {batches.loading ? <div className="p-6"><Spinner /></div> : !list.length ? <Empty icon={<FolderKanban className="h-8 w-8" />} title="No batches yet">Start your first launch from Google Drive.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {list.slice(0, 8).map((b) => (
                <li key={b.id}>
                  <Link href={["draft", "scheduled"].includes(b.status) ? `/launch?batch=${b.id}` : `/batches/${b.id}`} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50/80">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><FolderKanban className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{b.name}</p><p className="text-xs text-slate-500">{b.config?.clientName || "—"} · {fmtDate(b.created_at)}</p></div>
                    <span className="tabular text-xs text-slate-500">{b.counts.done}/{b.counts.total} ads</span>
                    <Badge tone={b.status}>{b.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Quick launch" actions={<Link href="/clients" className="text-xs font-semibold text-brand-600">Manage</Link>} pad={false}>
          {!clients.data?.data.length ? <Empty icon={<Users className="h-8 w-8" />} title="No clients yet"><Link className="text-brand-600 underline" href="/clients">Add a client</Link> with its ad account, Page and Drive folder.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {clients.data.data.filter((c) => !c.archived).map((c) => (
                <li key={c.id}><Link href={`/launch?client=${c.id}`} className="group flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-slate-50/80"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-600 text-xs font-semibold text-white">{initials(c.name)}</span><span className="flex-1"><span className="block font-medium">{c.name}</span><span className="block text-xs text-slate-500">{c.ad_account_name || "No ad account"}</span></span><ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" /></Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
