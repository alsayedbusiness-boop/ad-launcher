"use client";
import Link from "next/link";
import { useState } from "react";
import { Copy, Files, Trash2 } from "lucide-react";
import { api, Badge, Button, Card, Empty, ErrorBox, fmtDate, PageHeader, Select, Spinner, useApi, useToast } from "@/components/ui";

export default function Batches() {
  const [client, setClient] = useState("");
  const clients = useApi<{ data: any[] }>("/api/clients");
  const { data, loading, error, reload } = useApi<{ data: any[] }>(`/api/batches${client ? `?client=${client}` : ""}`, [client]);
  const toast = useToast();
  return (
    <div>
      <PageHeader title="Batches" subtitle="Review drafts, scheduled launches and completed batches" actions={
        <Select aria-label="Filter by client" value={client} onChange={(e) => setClient(e.target.value)} className="w-56"><option value="">All clients</option>{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
      } />
      <Card pad={false}>
        {error ? <ErrorBox>{error}</ErrorBox> : loading ? <div className="p-6"><Spinner /></div> : !data?.data.length ? <Empty icon={<Files size={32} />} title={client ? "No batches for this client" : "No batches yet"}>Save a draft from New launch to see it here.</Empty> : (
          <table className="batch-table w-full text-sm">
            <thead><tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="p-3">Batch</th><th className="p-3">Client</th><th className="p-3">Status</th><th className="p-3">Ads</th><th className="p-3">Created</th><th className="p-3">Scheduled / live</th><th /></tr></thead>
            <tbody>
              {data.data.map((b) => (
                <tr key={b.id} className="border-b border-slate-100 transition hover:bg-slate-50/70">
                  <td className="p-3"><Link className="inline-block py-1 font-semibold hover:text-brand-600" href={["draft", "scheduled"].includes(b.status) ? `/launch?batch=${b.id}` : `/batches/${b.id}`}>{b.name}</Link></td>
                  <td data-label="Client" className="p-3 text-slate-600">{b.config?.clientName || "No client"}</td>
                  <td data-label="Status" className="p-3"><Badge tone={b.status}>{b.status}</Badge></td>
                  <td data-label="Ads" className="p-3 text-slate-600">{b.counts.done}/{b.counts.total}{b.counts.errors ? <span className="text-red-600"> · {b.counts.errors} failed</span> : null}</td>
                  <td data-label="Created" className="p-3 text-slate-600">{fmtDate(b.created_at)}</td>
                  <td data-label="Schedule" className="p-3 text-slate-600">{b.status === "scheduled" ? fmtDate(b.scheduled_at) : b.config?.goLiveAt ? `${b.went_live ? "Live since" : "Live at"} ${fmtDate(b.config.goLiveAt)}` : "None"}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" title="Duplicate as new draft" onClick={async () => { const r = await api(`/api/batches/${b.id}/duplicate`, { method: "POST" }); location.href = `/launch?batch=${r.data.id}`; }}><Copy className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" title="Delete (does not delete ads in Meta)" onClick={async () => { if (!confirm("Delete this batch from the app? Ads already in Meta stay there.")) return; await api(`/api/batches/${b.id}`, { method: "DELETE" }); toast("Deleted"); reload(); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
