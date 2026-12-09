"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, FolderKanban, Rocket, Users } from "lucide-react";
import { Badge, Button, Card, Empty, fmtDate, PageHeader, Spinner, useApi } from "@/components/ui";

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
      <PageHeader title="Dashboard" subtitle="Your private launch workspace" actions={<Link href="/launch"><Button variant="primary"><Rocket className="h-4 w-4" /> New launch</Button></Link>} />
      {s && (!s.meta.connected || !s.google.connected) && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5" />
          <span className="flex-1">{!s.meta.connected && "Meta is not connected. "}{!s.google.connected && "Google Drive is not connected."}</span>
          <Link href="/settings" className="font-semibold underline">Open settings</Link>
        </div>
      )}
      {s?.demo && <div className="mb-5 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700">Demo mode: Meta and Google Drive are simulated. Nothing is sent to real ad accounts.</div>}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Stat label="Ads launched (30 days)" value={adsMonth} />
        <Stat label="Batches (30 days)" value={month.length} />
        <Stat label="Clients" value={clients.data?.data.filter((c) => !c.archived).length ?? "–"} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card title="Recent batches" actions={<Link href="/batches" className="text-xs font-semibold text-brand-600">View all</Link>} pad={false}>
          {batches.loading ? <div className="p-6"><Spinner /></div> : !list.length ? <Empty icon={<FolderKanban className="h-8 w-8" />} title="No batches yet">Start your first launch from Google Drive.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {list.slice(0, 8).map((b) => (
                <li key={b.id}>
                  <Link href={["draft", "scheduled"].includes(b.status) ? `/launch?batch=${b.id}` : `/batches/${b.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{b.name}</p><p className="text-xs text-slate-500">{b.config?.clientName || "—"} · {fmtDate(b.created_at)}</p></div>
                    <span className="text-xs text-slate-500">{b.counts.done}/{b.counts.total} ads</span>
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
                <li key={c.id}><Link href={`/launch?client=${c.id}`} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-slate-50"><span className="font-medium">{c.name}</span><ArrowRight className="h-4 w-4 text-slate-400" /></Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
const Stat = ({ label, value }: { label: string; value: any }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>
);
