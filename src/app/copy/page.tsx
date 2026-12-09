"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { api, Button, Card, Empty, Input, Label, Modal, PageHeader, Select, Spinner, Textarea, useApi, useToast } from "@/components/ui";

export default function CopyLibrary() {
  const { data, loading, reload } = useApi<{ data: any[] }>("/api/copysets");
  const clients = useApi<{ data: any[] }>("/api/clients");
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", client_id: "", bodies: "", titles: "", descriptions: "" });
  const toast = useToast();
  const split = (s: string) => s.split(/\n-{3,}\n/).map((x) => x.trim()).filter(Boolean);
  const cname = (id: string) => clients.data?.data.find((c) => c.id === id)?.name;
  return (
    <div>
      <PageHeader title="Copy library" subtitle="Saved primary texts and headlines you can load into any launch" actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New copy set</Button>} />
      {loading ? <Spinner /> : !data?.data.length ? <Card><Empty title="No copy sets yet">Save copy from the launcher or create one here.</Empty></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.data.map((s) => (
            <Card key={s.id} title={<span>{s.name} <span className="ml-1 text-xs font-normal text-slate-400">{s.client_id ? cname(s.client_id) : "All clients"}</span></span>} actions={<Button size="sm" variant="ghost" onClick={async () => { await api(`/api/copysets/${s.id}`, { method: "DELETE" }); toast("Deleted"); reload(); }}><Trash2 className="h-3.5 w-3.5" /></Button>}>
              <div className="space-y-2 text-sm">
                {s.bodies.map((b: string, i: number) => <p key={i} className="whitespace-pre-line rounded-lg bg-slate-50 p-2">{b}</p>)}
                {s.titles.length > 0 && <p className="text-slate-600"><b>Headlines:</b> {s.titles.join(" · ")}</p>}
                {s.descriptions.length > 0 && <p className="text-slate-600"><b>Descriptions:</b> {s.descriptions.join(" · ")}</p>}
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} wide title="New copy set" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={async () => {
        try {
          await api("/api/copysets", { method: "POST", body: { name: f.name, client_id: f.client_id || null, bodies: split(f.bodies), titles: f.titles.split("\n").map((x) => x.trim()).filter(Boolean), descriptions: f.descriptions.split("\n").map((x) => x.trim()).filter(Boolean) } });
          setOpen(false); setF({ name: "", client_id: "", bodies: "", titles: "", descriptions: "" }); reload(); toast("Saved");
        } catch (e: any) { toast(e.message, "err"); }
      }}>Save</Button></>}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div><Label>Client</Label><Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}><option value="">All clients</option>{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></div>
          </div>
          <div><Label hint="separate variations with a line of ---">Primary texts</Label><Textarea rows={8} value={f.bodies} onChange={(e) => setF({ ...f, bodies: e.target.value })} /></div>
          <div><Label hint="one per line">Headlines</Label><Textarea value={f.titles} onChange={(e) => setF({ ...f, titles: e.target.value })} /></div>
          <div><Label hint="one per line">Descriptions</Label><Textarea value={f.descriptions} onChange={(e) => setF({ ...f, descriptions: e.target.value })} /></div>
        </div>
      </Modal>
    </div>
  );
}
