"use client";
import { useMemo, useState } from "react";
import { Copy, RefreshCw, Search, Target } from "lucide-react";
import { api, Badge, Button, Card, cx, ErrorBox, Input, Label, Modal, Select, Spinner, useApi, useToast } from "./ui";

export type AdSetRef = { id: string; name: string; campaignName?: string };

export function AdSetsPanel({ account, value, onChange }: { account: string; value: AdSetRef[]; onChange: (v: AdSetRef[]) => void }) {
  const { data, loading, error, reload } = useApi<{ data: any[] }>(account ? `/api/meta/adsets?account=${account}` : null, [account]);
  const [q, setQ] = useState("");
  const [dupAdset, setDupAdset] = useState(false);
  const [dupCampaign, setDupCampaign] = useState(false);
  const adsets = data?.data || [];
  const filtered = useMemo(() => adsets.filter((a) => `${a.name} ${a.campaign?.name} ${a.id}`.toLowerCase().includes(q.toLowerCase())), [adsets, q]);
  const byCampaign = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const a of filtered) m.set(a.campaign?.name || "—", [...(m.get(a.campaign?.name || "—") || []), a]);
    return [...m.entries()];
  }, [filtered]);
  const selected = new Set(value.map((v) => v.id));
  const toggle = (a: any) => onChange(selected.has(a.id) ? value.filter((v) => v.id !== a.id) : [...value, { id: a.id, name: a.name, campaignName: a.campaign?.name }]);

  return (
    <Card
      icon={<Target className="h-4 w-4" />}
      title={<span>Ad sets <span className="ml-1 text-slate-400">{value.length} selected</span></span>}
      actions={<>
        <Button size="sm" variant="ghost" onClick={reload} title="Refresh"><RefreshCw className="h-3.5 w-3.5" /></Button>
        <Button size="sm" onClick={() => setDupAdset(true)} disabled={!account}><Copy className="h-3.5 w-3.5" /> Duplicate ad set</Button>
        <Button size="sm" onClick={() => setDupCampaign(true)} disabled={!account}><Copy className="h-3.5 w-3.5" /> Duplicate campaign</Button>
      </>}
    >
      {!account ? <p className="text-sm text-slate-500">Choose a client or ad account first.</p> : (
        <>
          <div className="relative mb-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input className="pl-9" placeholder="Search ad sets or campaigns" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {value.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {value.map((v) => (
                <button key={v.id} onClick={() => onChange(value.filter((x) => x.id !== v.id))} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-100 transition hover:bg-brand-100">{v.name} ×</button>
              ))}
            </div>
          )}
          <ErrorBox>{error}</ErrorBox>
          {loading ? <div className="py-4"><Spinner /></div> : (
            <div className="scroll-thin max-h-64 overflow-y-auto rounded-xl ring-1 ring-slate-200/80">
              {byCampaign.map(([camp, list]) => (
                <div key={camp}>
                  <p className="sticky top-0 bg-slate-50/95 px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-slate-500 backdrop-blur">{camp}</p>
                  {list.map((a) => (
                    <label key={a.id} className={cx("flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50", selected.has(a.id) && "bg-brand-50/60")}>
                      <input type="checkbox" checked={selected.has(a.id)} onChange={() => toggle(a)} className="accent-brand-600" />
                      <span className="flex-1 truncate">{a.name}</span>
                      <Badge tone={a.effective_status === "ACTIVE" ? "ACTIVE" : "PAUSED"}>{a.effective_status === "ACTIVE" ? "Active" : "Paused"}</Badge>
                    </label>
                  ))}
                </div>
              ))}
              {!filtered.length && <p className="p-4 text-sm text-slate-500">No ad sets found.</p>}
            </div>
          )}
        </>
      )}
      <DuplicateAdSet open={dupAdset} onClose={() => setDupAdset(false)} adsets={adsets} onDone={(r) => { reload(); onChange([...value, r]); }} />
      <DuplicateCampaign open={dupCampaign} onClose={() => setDupCampaign(false)} account={account} adsets={adsets} onDone={(list) => { reload(); onChange([...value, ...list]); }} />
    </Card>
  );
}

function DuplicateAdSet({ open, onClose, adsets, onDone }: { open: boolean; onClose: () => void; adsets: any[]; onDone: (a: AdSetRef) => void }) {
  const [src, setSrc] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();
  const source = adsets.find((a) => a.id === src);
  return (
    <Modal open={open} onClose={onClose} title="Duplicate an ad set" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!src || !name} onClick={async () => {
      setBusy(true); setErr("");
      try {
        const r = await api("/api/meta/duplicate", { method: "POST", body: { type: "adset", id: src, name } });
        toast("Ad set duplicated (paused) and selected");
        onDone({ id: r.id, name, campaignName: source?.campaign?.name }); onClose();
      } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
    }}>Duplicate</Button></>}>
      <p className="mb-4 text-sm text-slate-500">Copies targeting, budget and placements without the ads. The copy is created paused, and your new creatives will go into it.</p>
      <Label>Source ad set</Label>
      <Select value={src} onChange={(e) => { setSrc(e.target.value); const a = adsets.find((x) => x.id === e.target.value); if (a) setName(`${a.name}_v2`); }}>
        <option value="">Choose…</option>
        {adsets.map((a) => <option key={a.id} value={a.id}>{a.campaign?.name} › {a.name}</option>)}
      </Select>
      <div className="mt-3"><Label>New ad set name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
    </Modal>
  );
}

function DuplicateCampaign({ open, onClose, account, adsets, onDone }: { open: boolean; onClose: () => void; account: string; adsets: any[]; onDone: (a: AdSetRef[]) => void }) {
  const { data } = useApi<{ data: any[] }>(open && account ? `/api/meta/campaigns?account=${account}` : null, [open, account]);
  const [src, setSrc] = useState("");
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();
  const children = adsets.filter((a) => a.campaign?.id === src);
  return (
    <Modal open={open} onClose={onClose} title="Duplicate a campaign" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!src || !name} onClick={async () => {
      setBusy(true); setErr("");
      try {
        const list = children.filter((a) => picked.has(a.id)).map((a) => ({ id: a.id, name: a.name }));
        const r = await api("/api/meta/duplicate", { method: "POST", body: { type: "campaign", id: src, name, adsets: list } });
        toast(`Campaign duplicated with ${r.adsets.length} ad set(s), all paused`);
        onDone(r.adsets.map((a: any) => ({ ...a, campaignName: name }))); onClose();
      } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
    }}>Duplicate</Button></>}>
      <p className="mb-4 text-sm text-slate-500">Copies the campaign (objective, budget settings) and the ad sets you tick, without ads. Everything is created paused.</p>
      <Label>Source campaign</Label>
      <Select value={src} onChange={(e) => { setSrc(e.target.value); const c = data?.data.find((x) => x.id === e.target.value); if (c) setName(`${c.name}_copy`); setPicked(new Set(adsets.filter((a) => a.campaign?.id === e.target.value).map((a) => a.id))); }}>
        <option value="">Choose…</option>
        {(data?.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <div className="mt-3"><Label>New campaign name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
      {children.length > 0 && (
        <div className="mt-3">
          <Label>Ad sets to copy</Label>
          {children.map((a) => (
            <label key={a.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" className="accent-brand-600" checked={picked.has(a.id)} onChange={() => { const s = new Set(picked); s.has(a.id) ? s.delete(a.id) : s.add(a.id); setPicked(s); }} /> {a.name}</label>
          ))}
        </div>
      )}
      <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
    </Modal>
  );
}
