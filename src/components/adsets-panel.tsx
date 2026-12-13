"use client";
import { useEffect, useMemo, useState } from "react";
import { Copy, Plus, RefreshCw, Search, Target } from "lucide-react";
import { api, Badge, Button, Card, cx, ErrorBox, Input, Label, Modal, Segmented, Select, Spinner, Toggle, useApi, useToast } from "./ui";
import { CONVERSION_EVENTS, OBJECTIVES, SPECIAL_CATEGORIES, type GeoLocation, type NewAdSet } from "@/lib/campaign-shared";

export type AdSetRef = { id: string; name: string; campaignName?: string };

export type AdSetsCtx = { currency?: string; pageId?: string; pixelId?: string; clientName?: string };

export function AdSetsPanel({ account, value, onChange, ctx = {} }: { account: string; value: AdSetRef[]; onChange: (v: AdSetRef[]) => void; ctx?: AdSetsCtx }) {
  const { data, loading, error, reload } = useApi<{ data: any[] }>(account ? `/api/meta/adsets?account=${account}` : null, [account]);
  const [q, setQ] = useState("");
  const [dupAdset, setDupAdset] = useState(false);
  const [dupCampaign, setDupCampaign] = useState(false);
  const [create, setCreate] = useState(false);
  const adsets = data?.data || [];
  const filtered = useMemo(() => adsets.filter((a) => `${a.name} ${a.campaign?.name} ${a.id}`.toLowerCase().includes(q.toLowerCase())), [adsets, q]);
  const byCampaign = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const a of filtered) m.set(a.campaign?.name || "Not set", [...(m.get(a.campaign?.name || "Not set") || []), a]);
    return [...m.entries()];
  }, [filtered]);
  const selected = new Set(value.map((v) => v.id));
  const toggle = (a: any) => onChange(selected.has(a.id) ? value.filter((v) => v.id !== a.id) : [...value, { id: a.id, name: a.name, campaignName: a.campaign?.name }]);

  return (
    <Card
      icon={<Target className="h-4 w-4" />}
      title={<span>Ad sets <span className="ml-2 text-sm font-normal text-slate-500">{value.length} selected</span></span>}
      actions={<Button size="sm" variant="ghost" onClick={reload} disabled={!account || loading} title="Refresh ad sets"><RefreshCw className="h-3.5 w-3.5" /></Button>}
    >
      {!account ? <p className="text-sm text-slate-500">Choose a client or ad account first.</p> : (
        <>
          <div className="mb-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setCreate(true)}><Plus className="h-3.5 w-3.5" /> New campaign / ad set</Button>
            <Button size="sm" onClick={() => setDupAdset(true)}><Copy className="h-3.5 w-3.5" /> Duplicate ad set</Button>
            <Button size="sm" onClick={() => setDupCampaign(true)}><Copy className="h-3.5 w-3.5" /> Duplicate campaign</Button>
          </div>
          <div className="relative mb-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input aria-label="Search ad sets or campaigns" className="pl-9" placeholder="Search ad sets or campaigns" value={q} onChange={(e) => setQ(e.target.value)} />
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
                  <p className="sticky top-0 bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{camp}</p>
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
      <CreateAdSet open={create} onClose={() => setCreate(false)} account={account} ctx={ctx} onDone={(r) => { reload(); onChange([...value, r]); }} />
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
      <Label htmlFor="components-source-ad-set">Source ad set</Label>
      <Select id="components-source-ad-set" value={src} onChange={(e) => { setSrc(e.target.value); const a = adsets.find((x) => x.id === e.target.value); if (a) setName(`${a.name}_v2`); }}>
        <option value="">Choose…</option>
        {adsets.map((a) => <option key={a.id} value={a.id}>{a.campaign?.name} › {a.name}</option>)}
      </Select>
      <div className="mt-3"><Label htmlFor="components-new-ad-set-name">New ad set name</Label><Input id="components-new-ad-set-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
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
        toast(`Campaign duplicated with ${r.adsets.length} paused ${r.adsets.length === 1 ? "ad set" : "ad sets"}`);
        onDone(r.adsets.map((a: any) => ({ ...a, campaignName: name }))); onClose();
      } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
    }}>Duplicate</Button></>}>
      <p className="mb-4 text-sm text-slate-500">Copies the campaign (objective, budget settings) and the ad sets you tick, without ads. Everything is created paused.</p>
      <Label htmlFor="components-source-campaign">Source campaign</Label>
      <Select id="components-source-campaign" value={src} onChange={(e) => { setSrc(e.target.value); const c = data?.data.find((x) => x.id === e.target.value); if (c) setName(`${c.name}_copy`); setPicked(new Set(adsets.filter((a) => a.campaign?.id === e.target.value).map((a) => a.id))); }}>
        <option value="">Choose…</option>
        {(data?.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <div className="mt-3"><Label htmlFor="components-new-campaign-name">New campaign name</Label><Input id="components-new-campaign-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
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

const today = () => new Date().toISOString().slice(0, 10);

function CreateAdSet({ open, onClose, account, ctx, onDone }: { open: boolean; onClose: () => void; account: string; ctx: AdSetsCtx; onDone: (a: AdSetRef) => void }) {
  const campaigns = useApi<{ data: any[] }>(open && account ? `/api/meta/campaigns?account=${account}` : null, [open, account]);
  const pixels = useApi<{ pixels: any[] }>(open && account ? `/api/meta/pages?account=${account}` : null, [open, account]);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [campId, setCampId] = useState("");
  const [camp, setCamp] = useState({ name: "", objective: "OUTCOME_SALES" as string, cbo: false, dailyBudget: "", specialCategory: "" });
  const [as, setAs] = useState({ name: "", dailyBudget: "", pixelId: "", event: "PURCHASE", countries: "NL", locations: [{ key: "NL", type: "country", name: "Netherlands", country: "NL" }] as GeoLocation[], ageMin: 18, ageMax: 65, gender: "all" as NewAdSet["gender"], advantageAudience: true, startTime: "", active: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();
  const existing = campaigns.data?.data.find((c) => c.id === campId);
  const objective = mode === "new" ? camp.objective : existing?.objective || "";
  const cbo = mode === "new" ? camp.cbo : !!(existing?.daily_budget || existing?.lifetime_budget);
  const needsPixel = OBJECTIVES.find((o) => o.value === objective)?.needsPixel;
  const pixelList = pixels.data?.pixels || [];
  const pixelId = as.pixelId || ctx.pixelId || (pixelList.length === 1 ? pixelList[0].id : "");
  const cur = ctx.currency || "EUR";

  // Sensible default names the first time the window opens.
  const prefix = ctx.clientName ? `${ctx.clientName}_` : "";
  useEffect(() => {
    if (!open) return;
    setCamp((c) => (c.name ? c : { ...c, name: `${prefix}Sales_${today()}` }));
    setAs((a) => (a.name ? a : { ...a, name: `Broad_${a.locations.map((l) => (l.type === "country" ? l.key : l.name)).join("-") || "NL"}_${today()}` }));
  }, [open, prefix]);

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const adset = {
        ...as,
        pixelId: needsPixel ? pixelId : undefined,
        event: as.event,
        countries: as.locations.filter((l) => l.type === "country").map((l) => l.key),
        locations: as.locations,
        dailyBudget: cbo ? undefined : Number(as.dailyBudget.replace(",", ".")),
        startTime: as.startTime ? new Date(as.startTime).toISOString() : undefined,
      };
      const body: any = { account, currency: cur, pageId: ctx.pageId, adset };
      if (mode === "new") body.campaign = { ...camp, dailyBudget: camp.cbo ? Number(camp.dailyBudget.replace(",", ".")) : undefined };
      else {
        if (!existing) throw new Error("Choose a campaign");
        body.existing = { id: existing.id, name: existing.name, objective: existing.objective, cbo };
      }
      const r = await api("/api/meta/create", { method: "POST", body });
      toast(mode === "new" ? "Campaign and ad set created (paused) and selected" : "Ad set created and selected");
      onDone(r.adset);
      // Fresh form next time (keeps targeting, clears names and budgets).
      setCamp((c) => ({ ...c, name: "", dailyBudget: "" }));
      setAs((a) => ({ ...a, name: "", dailyBudget: "" }));
      setCampId("");
      onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} wide title="Create campaign or ad set" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!as.name || (mode === "new" ? !camp.name : !campId)} onClick={submit}>{mode === "new" ? "Create campaign + ad set" : "Create ad set"}</Button></>}>
      <div className="mb-5"><Segmented value={mode} onChange={setMode} options={[{ value: "new", label: "New campaign" }, { value: "existing", label: "New ad set in existing campaign" }]} /></div>

      {mode === "new" ? (
        <section className="mb-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Campaign</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label htmlFor="components-campaign-name">Campaign name</Label><Input id="components-campaign-name" value={camp.name} onChange={(e) => setCamp({ ...camp, name: e.target.value })} /></div>
            <div><Label htmlFor="components-objective">Objective</Label>
              <Select id="components-objective" value={camp.objective} onChange={(e) => setCamp({ ...camp, objective: e.target.value })}>{OBJECTIVES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></div>
            <div><Label>Budget</Label>
              <Segmented value={camp.cbo ? "cbo" : "abo"} onChange={(v) => setCamp({ ...camp, cbo: v === "cbo" })} options={[{ value: "abo", label: "Per ad set (ABO)" }, { value: "cbo", label: "Campaign budget (CBO)" }]} /></div>
            {camp.cbo && <div><Label htmlFor="components-daily-campaign-budget-cur">Daily campaign budget ({cur})</Label><Input id="components-daily-campaign-budget-cur" inputMode="decimal" placeholder="50" value={camp.dailyBudget} onChange={(e) => setCamp({ ...camp, dailyBudget: e.target.value })} /></div>}
            <div><Label htmlFor="components-special-ad-category">Special ad category</Label>
              <Select id="components-special-ad-category" value={camp.specialCategory} onChange={(e) => setCamp({ ...camp, specialCategory: e.target.value })}>{SPECIAL_CATEGORIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></div>
          </div>
        </section>
      ) : (
        <section className="mb-5">
          <Label htmlFor="components-campaign">Campaign</Label>
          <Select id="components-campaign" value={campId} onChange={(e) => setCampId(e.target.value)}>
            <option value="">Choose…</option>
            {(campaigns.data?.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.daily_budget || c.lifetime_budget ? " · CBO" : ""}</option>)}
          </Select>
          {existing && <p className="mt-1 text-xs text-slate-500">{OBJECTIVES.find((o) => o.value === existing.objective)?.label || existing.objective} · {cbo ? "budget is set on the campaign" : "budget is set per ad set"}</p>}
        </section>
      )}

      <section className="space-y-3 border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Ad set</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="components-ad-set-name">Ad set name</Label><Input id="components-ad-set-name" value={as.name} onChange={(e) => setAs({ ...as, name: e.target.value })} /></div>
          {!cbo && <div><Label htmlFor="components-daily-budget-cur">Daily budget ({cur})</Label><Input id="components-daily-budget-cur" inputMode="decimal" placeholder="20" value={as.dailyBudget} onChange={(e) => setAs({ ...as, dailyBudget: e.target.value })} /></div>}
          {needsPixel && <>
            <div><Label htmlFor="components-pixel">Pixel</Label>
              <Select id="components-pixel" value={pixelId} onChange={(e) => setAs({ ...as, pixelId: e.target.value })}>
                <option value="">Choose…</option>
                {pixelList.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select></div>
            <div><Label htmlFor="components-conversion-event">Conversion event</Label>
              <Select id="components-conversion-event" value={as.event} onChange={(e) => setAs({ ...as, event: e.target.value })}>{CONVERSION_EVENTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></div>
          </>}
          <div className="sm:col-span-2"><Label hint="countries, provinces, cities, postcodes">Locations</Label><LocationPicker value={as.locations} onChange={(locations) => setAs({ ...as, locations })} /></div>
          <div><Label>Gender</Label><Segmented value={as.gender} onChange={(v) => setAs({ ...as, gender: v })} options={[{ value: "all", label: "All" }, { value: "women", label: "Women" }, { value: "men", label: "Men" }]} /></div>
          <div><Label>Age</Label>
            <div className="flex items-center gap-2">
              <Input aria-label="Minimum age" type="number" min={18} max={65} value={as.ageMin} onChange={(e) => setAs({ ...as, ageMin: Number(e.target.value) })} />
              <span className="shrink-0 text-sm text-slate-500">to</span>
              <Input aria-label="Maximum age" type="number" min={18} max={65} disabled={as.advantageAudience} value={as.advantageAudience ? 65 : as.ageMax} onChange={(e) => setAs({ ...as, ageMax: Number(e.target.value) })} />
            </div></div>
          <div><Label htmlFor="components-start" hint="empty = start now">Start</Label><Input id="components-start" type="datetime-local" value={as.startTime} onChange={(e) => setAs({ ...as, startTime: e.target.value })} /></div>
        </div>
        <Toggle checked={as.advantageAudience} onChange={(v) => setAs({ ...as, advantageAudience: v })} label="Advantage+ audience (Meta may go beyond your age and gender settings)" />
        <Toggle checked={as.active} onChange={(v) => setAs({ ...as, active: v })} label="Ad set active (otherwise paused; the campaign is always created paused)" />
        <p className="text-xs text-slate-500">Placements: Advantage+ (automatic). You can fine-tune targeting in Ads Manager afterwards.</p>
      </section>
      <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
    </Modal>
  );
}


// Search Meta's locations (country, region/province, city, postcode) and pick several, like Ads Manager.
function LocationPicker({ value, onChange }: { value: GeoLocation[]; onChange: (v: GeoLocation[]) => void }) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const res = useApi<{ data: GeoLocation[] }>(debounced.length >= 2 ? `/api/meta/locations?q=${encodeURIComponent(debounced)}` : null, [debounced]);
  const TYPE: Record<string, string> = { country: "Country", region: "Region", city: "City", zip: "Postcode", geo_market: "Market" };
  const add = (l: GeoLocation) => { if (!value.some((v) => v.key === l.key && v.type === l.type)) onChange([...value, l.type === "city" ? { ...l, radius: 0 } : l]); setQ(""); setDebounced(""); };
  return (
    <div className="space-y-2">
      {!!value.length && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((l) => (
            <span key={l.type + l.key} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2 py-1 text-xs text-brand-800 ring-1 ring-brand-100">
              <span className="text-xs uppercase text-brand-500">{TYPE[l.type] || l.type}</span>
              {l.name}{l.type !== "country" && l.country ? `, ${l.country}` : ""}
              {l.type === "city" && (
                <select aria-label="Location radius" className="rounded bg-surface px-1 text-xs ring-1 ring-brand-100" value={l.radius || 0} onChange={(e) => onChange(value.map((v) => (v === l ? { ...v, radius: Number(e.target.value) || undefined } : v)))}>
                  {[0, 10, 17, 25, 40, 50, 80].map((r) => <option key={r} value={r}>{r ? `+${r} km` : "city only"}</option>)}
                </select>
              )}
              <button type="button" className="text-brand-400 hover:text-brand-800" onClick={() => onChange(value.filter((v) => v !== l))}>×</button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Input aria-label="Search locations" placeholder="Search a country, province or city, e.g. Noord-Holland, Amsterdam" value={q} onChange={(e) => setQ(e.target.value)} />
        {debounced.length >= 2 && (
          <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl bg-surface p-1 shadow-lg ring-1 ring-slate-200">
            {res.loading && <p className="p-2 text-xs text-slate-400">Searching…</p>}
            {res.error && <p className="p-2 text-xs text-red-600">{res.error}</p>}
            {!res.loading && !res.error && !res.data?.data.length && <p className="p-2 text-xs text-slate-400">No locations found</p>}
            {res.data?.data.map((l) => (
              <button key={l.type + l.key} type="button" onClick={() => add(l)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50">
                <span>{l.name}<span className="text-slate-400">{[l.type !== "region" ? l.region : "", l.type !== "country" ? l.country : ""].filter(Boolean).map((x) => `, ${x}`).join("")}</span></span>
                <span className="text-xs uppercase text-slate-400">{TYPE[l.type] || l.type}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
