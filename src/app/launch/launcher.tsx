"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CalendarClock, Eye, Megaphone, SlidersHorizontal, Type, FolderOpen, Grid3x3, Image as ImageIcon, Layers, Link2, Pencil, Plus, Send, Save, Scissors, Share2, Table2, Trash2, Video, X, MessagesSquare, Gauge,
} from "lucide-react";
import {
  api, Badge, Button, Card, cx, ErrorBox, Input, Label, Modal, Segmented, Select, Textarea, Toggle, useApi, useToast,
} from "@/components/ui";
import { DrivePicker, type DriveItem } from "@/components/drive-picker";
import { PostsPicker } from "@/components/posts-picker";
import { ScorePill, ScoreView, type ScoreResult } from "@/components/score";
import { AdSetsPanel } from "@/components/adsets-panel";
import { missingRatios, placementChecks } from "@/lib/placements";
import { textVariants } from "@/lib/creative";
import { LaunchProgress } from "@/components/launch-runner";
import { FeedMock, StoryMock, pickFile } from "@/components/ad-mockup";
import { groupFiles, ratioFrom } from "@/lib/grouping";
import { applyTemplate, NAMING_TOKENS, today } from "@/lib/naming";
import { CTAS, ENHANCEMENTS } from "@/lib/creative";
import type { BatchConfig, CreativeGroup, MediaFile, Override } from "@/lib/types";

const DEFAULT_NAMING = "{client}_{filename}_{type}_{ratio}_{date}";
function emptyConfig(): BatchConfig {
  return {
    adAccountId: "", pageId: "", igUserId: "", adsets: [], groups: [], posts: [],
    copy: { bodies: [""], titles: [""], descriptions: [], cta: "SHOP_NOW", link: "", displayLink: "", utm: "utm_source=facebook&utm_medium=paid_social&utm_campaign={adset}&utm_content={filename}" },
    naming: DEFAULT_NAMING, status: "PAUSED", enhancements: {}, sendEnhancements: true, multiAdvertiser: false, goLiveAt: null, overrides: {}, autoGroup: true,
  };
}

const toMedia = (f: DriveItem): MediaFile => {
  const m = f.imageMediaMetadata || f.videoMediaMetadata;
  return { id: f.id, name: f.name, mimeType: f.mimeType, size: f.size ? Number(f.size) : undefined, width: m?.width, height: m?.height, ratio: ratioFrom(f.name, m?.width, m?.height) };
};
const thumb = (id: string) => `/api/drive/thumb/${id}`;

export function Launcher() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [batchId, setBatchId] = useState<string | null>(params.get("batch"));
  const [batchName, setBatchName] = useState(`Batch ${today()}`);
  const [batchStatus, setBatchStatus] = useState("draft");
  const [cfg, setCfg] = useState<BatchConfig>(emptyConfig);
  const [clientId, setClientId] = useState<string>(params.get("client") || "");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [picker, setPicker] = useState(false);
  const [thumbFor, setThumbFor] = useState<string | null>(null);
  const [postsOpen, setPostsOpen] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [schedule, setSchedule] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [scores, setScores] = useState<Record<string, ScoreResult | "busy">>({});
  const [scoreOpen, setScoreOpen] = useState<string | null>(null);

  const clients = useApi<{ data: any[] }>("/api/clients");
  const client = clients.data?.data.find((c) => c.id === clientId);
  const pages = useApi<{ data: any[] }>(cfg.adAccountId ? `/api/meta/pages?account=${cfg.adAccountId}` : null, [cfg.adAccountId]);
  const igs = useApi<{ data: { id: string; username: string }[] }>(cfg.adAccountId && cfg.pageId ? `/api/meta/instagram?account=${cfg.adAccountId}&page=${cfg.pageId}${cfg.igUserId ? `&id=${cfg.igUserId}` : ""}` : null, [cfg.adAccountId, cfg.pageId]);
  const copySets = useApi<{ data: any[] }>(`/api/copysets${clientId ? `?client=${clientId}` : ""}`, [clientId]);

  const set = (patch: Partial<BatchConfig>) => setCfg((c) => ({ ...c, ...patch }));
  const setCopy = (patch: Partial<BatchConfig["copy"]>) => setCfg((c) => ({ ...c, copy: { ...c.copy, ...patch } }));

  // Load an existing draft.
  useEffect(() => {
    const id = params.get("batch");
    if (!id) return;
    api(`/api/batches/${id}`).then((r) => {
      setBatchId(id); setBatchName(r.data.name); setBatchStatus(r.data.status);
      setCfg({ ...emptyConfig(), ...r.data.config });
      setClientId(r.data.client_id || "");
    }).catch((e) => setErr(e.message));
  }, [params]);

  // Apply client defaults when a client is chosen on a new batch.
  function applyClient(c: any) {
    const d = c?.defaults || {};
    setClientId(c?.id || "");
    setCfg((cur) => ({
      ...cur,
      clientId: c?.id, clientName: c?.name, adAccountId: c?.ad_account_id || "", pageId: c?.page_id || "", igUserId: c?.ig_user_id || "",
      adsets: cur.adAccountId === c?.ad_account_id ? cur.adsets : [],
      naming: d.naming || cur.naming,
      status: d.status || cur.status,
      enhancements: d.enhancements || {},
      sendEnhancements: d.sendEnhancements ?? true,
      multiAdvertiser: d.multiAdvertiser ?? false,
      autoGroup: d.autoGroup ?? true,
      copy: { ...cur.copy, cta: d.cta || cur.copy.cta, link: d.link || cur.copy.link, displayLink: d.displayLink || "", utm: d.utm ?? cur.copy.utm },
    }));
  }
  useEffect(() => {
    if (!params.get("batch") && params.get("client") && clients.data && !cfg.clientId) applyClient(clients.data.data.find((c) => c.id === params.get("client")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients.data]);

  // ----- creatives -----
  const allFiles = useMemo(() => cfg.groups.flatMap((g) => g.files), [cfg.groups]);
  function addFiles(items: DriveItem[]) {
    const existing = new Set(allFiles.map((f) => f.id));
    const media = items.filter((f) => !existing.has(f.id)).map(toMedia);
    if (!media.length) return;
    const regrouped = groupFiles([...allFiles, ...media], cfg.autoGroup !== false);
    // keep thumbnails chosen for existing groups
    const thumbs = new Map(cfg.groups.map((g) => [g.key, g.thumbnailFileId]));
    set({ groups: regrouped.map((g) => ({ ...g, thumbnailFileId: thumbs.get(g.key) })) });
    toast(`${media.length} ${media.length === 1 ? "file" : "files"} added`);
  }
  const removeGroup = (key: string) => set({ groups: cfg.groups.filter((g) => g.key !== key) });
  const splitGroup = (g: CreativeGroup) => set({ groups: cfg.groups.flatMap((x) => (x.key === g.key ? x.files.map((f) => ({ key: f.id, baseName: x.baseName + "_" + f.ratio, files: [f] })) : [x])) });
  const setAutoGroup = (v: boolean) => set({ autoGroup: v, groups: groupFiles(allFiles, v) });
  const setOverride = (key: string, o: Override) => set({ overrides: { ...cfg.overrides, [key]: { ...cfg.overrides[key], ...o } } });

  const adsetsCount = Math.max(1, cfg.adsets.length);
  // Pre-launch score from the client's creative memory (Creative analysis page).
  const scoreGroup = async (g: CreativeGroup) => {
    if (!clientId) return toast("Choose a client first", "err");
    setScores((s) => ({ ...s, [g.key]: "busy" }));
    const o = cfg.overrides[g.key] || {};
    try {
      const res = await api<ScoreResult>("/api/analysis/score", { method: "POST", body: {
        client: clientId, name: g.baseName, fileIds: g.files.map((f) => f.id), isVideo: g.files.some((f) => f.mimeType.startsWith("video")),
        bodies: o.bodies?.length ? o.bodies : cfg.copy.bodies, titles: o.titles?.length ? o.titles : cfg.copy.titles,
      } });
      setScores((s) => ({ ...s, [g.key]: res }));
    } catch (e: any) {
      toast(e.message, "err");
      setScores((s) => { const n = { ...s }; delete n[g.key]; return n; });
    }
  };
  const scoreAll = async () => {
    const todo = cfg.groups.filter((g) => !scores[g.key]);
    for (let i = 0; i < todo.length; i += 3) await Promise.all(todo.slice(i, i + 3).map(scoreGroup));
  };
  const adsTotal = cfg.adsets.length * (cfg.groups.length + cfg.posts.length);
  const nameFor = (g: CreativeGroup, i: number) => {
    const kinds = new Set(g.files.map((f) => (f.mimeType.startsWith("video") ? "video" : "image")));
    return cfg.overrides[g.key]?.adName || applyTemplate(cfg.naming, {
      filename: g.baseName, date: today(), client: cfg.clientName, adset: cfg.adsets[0]?.name || "{adset}", campaign: cfg.adsets[0]?.campaignName || "",
      type: kinds.size > 1 ? "mixed" : [...kinds][0], ratio: g.files.map((f) => f.ratio).join("+"), n: i + 1, batch: batchName,
    });
  };

  // ----- persistence -----
  async function save(silent = false) {
    setSaving(true); setErr("");
    try {
      const body = { name: batchName, client_id: clientId || null, config: { ...cfg, clientId, clientName: client?.name || cfg.clientName } };
      let id = batchId;
      if (id) await api(`/api/batches/${id}`, { method: "PATCH", body });
      else {
        const r = await api("/api/batches", { method: "POST", body });
        id = r.data.id; setBatchId(id);
        router.replace(`/launch?batch=${id}`);
      }
      if (!silent) toast("Draft saved");
      return id!;
    } catch (e: any) { setErr(e.message); toast(e.message, "err"); throw e; } finally { setSaving(false); }
  }

  const problems = [
    !cfg.adAccountId && "Choose a client",
    !cfg.pageId && "Choose a Facebook Page",
    !cfg.adsets.length && "Select at least one ad set",
    !cfg.groups.length && !cfg.posts.length && "Add creatives",
    cfg.groups.length > 0 && !cfg.copy.link.trim() && "Add the website link",
    cfg.groups.length > 0 && !cfg.copy.bodies.some((b) => b.trim()) && "Add a primary text",
  ].filter(Boolean) as string[];
  const locked = !["draft", "scheduled"].includes(batchStatus);
  const ratioGaps = cfg.groups.filter((g) => missingRatios(g.files.map((f) => f.ratio)).length > 0).length;

  return (
    <div className="launch-editor">
      {/* top bar */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="mr-2 w-full sm:w-auto">
          <h1 className="text-sm font-medium text-slate-500">{batchId ? "Batch name" : "New launch"}</h1>
          <input aria-label="Batch name" value={batchName} onChange={(e) => setBatchName(e.target.value)} className="-ml-1 w-72 rounded-lg bg-transparent px-1 text-[24px] font-semibold tracking-[-0.02em] outline-none transition hover:bg-slate-100 focus:bg-surface focus:ring-2 focus:ring-brand-500" />
        </div>
        <div className="flex-1" />
        <Select aria-label="Client" value={clientId} onChange={(e) => applyClient(clients.data?.data.find((c) => c.id === e.target.value))} className="sm:max-w-[220px]">
          <option value="">Choose client…</option>
          {clients.data?.data.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        {cfg.adAccountId && (
          <Select aria-label="Facebook Page" value={cfg.pageId} onChange={(e) => {
            const p = pages.data?.data.find((x) => x.id === e.target.value);
            set({ pageId: e.target.value, igUserId: p?.instagram_business_account?.id || cfg.igUserId || "" });
          }} className="sm:max-w-[220px]">
            <option value="">Facebook Page…</option>
            {(pages.data?.data || (client?.page_id ? [{ id: client.page_id, name: client.page_name }] : [])).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        )}
        {cfg.pageId && (
          <Select value={cfg.igUserId || ""} onChange={(e) => set({ igUserId: e.target.value })} className="sm:max-w-[220px]" title="Instagram account used for these ads">
            <option value="">Use Facebook Page</option>
            {[...(igs.data?.data || []), ...(cfg.igUserId && !igs.data?.data.some((a) => a.id === cfg.igUserId) ? [{ id: cfg.igUserId, username: client?.ig_username && client.ig_username !== "custom" ? client.ig_username : cfg.igUserId }] : [])].map((a: any) => <option key={a.id} value={a.id}>Instagram: @{a.username}</option>)}
          </Select>
        )}
        <Badge tone={batchStatus}>{batchStatus}</Badge>
        {!clients.data?.data.length && !clients.loading && <Link className="text-sm text-brand-600 underline" href="/clients">Add your first client →</Link>}
      </div>
      {locked && <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">This batch was already launched. <Link className="underline" href={`/batches/${batchId}`}>See results</Link> or duplicate it from Batches to reuse the setup.</div>}
      <ErrorBox>{err}</ErrorBox>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(22rem,39%)_minmax(0,1fr)]">
        {/* LEFT */}
        <div className="space-y-5">
          <AdSetsPanel account={cfg.adAccountId} value={cfg.adsets} onChange={(adsets) => set({ adsets })} ctx={{ currency: client?.currency, pageId: cfg.pageId, pixelId: client?.pixel_id, clientName: client?.name || cfg.clientName }} />
          <CopyCard cfg={cfg} setCopy={setCopy} copySets={copySets.data?.data || []} clientId={clientId} reloadSets={copySets.reload} />
          <SettingsCard cfg={cfg} set={set} firstName={cfg.groups[0] ? nameFor(cfg.groups[0], 0) : ""} />
        </div>

        {/* RIGHT */}
        <Card
          pad={false}
          icon={<Megaphone className="h-4 w-4" />}
          title={`Creatives (${cfg.groups.length + cfg.posts.length})`}
          actions={<>
            <Button size="sm" onClick={() => setPostsOpen(true)} disabled={!cfg.pageId}><MessagesSquare className="h-3.5 w-3.5" /> Existing posts</Button>
            <Button size="sm" variant="primary" onClick={() => setPicker(true)}><Plus className="h-3.5 w-3.5" /> Add from Drive</Button>
          </>}
        >
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-2 sm:px-5">
            <Toggle checked={cfg.autoGroup !== false} onChange={setAutoGroup} label={<span className="text-xs">Group placements</span>} />
            <Segmented value={view} onChange={setView} options={[{ value: "grid", ariaLabel: "Grid view", label: <Grid3x3 className="h-3.5 w-3.5" /> }, { value: "table", ariaLabel: "Table view", label: <Table2 className="h-3.5 w-3.5" /> }]} />
            <Button className="sm:ml-auto" size="sm" onClick={scoreAll} disabled={!cfg.groups.length || !clientId} title="Score every creative against this client's winners and losers"><Gauge className="h-3.5 w-3.5" /> Pre-score</Button>
          </div>
          <div className="p-4 sm:p-5">
            {!cfg.groups.length && !cfg.posts.length ? (
              <button onClick={() => setPicker(true)} className="flex min-h-64 p-5 xl:min-h-80 w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-slate-500 transition hover:border-brand-400 hover:bg-brand-50">
                <span className="text-brand-600"><FolderOpen className="h-7 w-7" /></span>
                <span className="text-[15px] font-semibold text-slate-800">Add creatives from Google Drive</span>
                <span className="max-w-sm text-sm leading-relaxed">Use matching names like <code>hook1_9x16.mp4</code> + <code>hook1_4x5.mp4</code> to group placements in one ad.</span>
              </button>
            ) : view === "grid" ? (
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
                {cfg.groups.map((g, i) => (
                  <div key={g.key} className="group overflow-hidden rounded-2xl bg-surface shadow-soft ring-1 ring-slate-200/80 transition hover:ring-brand-400">
                    <div className="relative flex aspect-[4/5] gap-0.5 bg-slate-100">
                      {g.files.map((f) => (
                        <div key={f.id} className="relative flex-1 overflow-hidden">
                          <img src={thumb(f.id)} alt="" className="h-full w-full object-cover" />
                          <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 text-xs font-semibold text-white backdrop-blur">
                            {f.mimeType.startsWith("video") ? <Video className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}{f.ratio}
                          </span>
                        </div>
                      ))}
                      {g.files.length > 1 && <span className="absolute right-2 bottom-8 flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur"><Layers className="h-3 w-3" /> {g.files.length} placements</span>}
                      <div className="absolute inset-x-2 top-2 flex flex-wrap gap-1">
                        <IconBtn title="Edit this ad" onClick={() => setEditKey(g.key)}><Pencil className="h-3.5 w-3.5" /></IconBtn>
                        {g.files.length > 1 && <IconBtn title="Split into separate ads" onClick={() => splitGroup(g)}><Scissors className="h-3.5 w-3.5" /></IconBtn>}
                        {g.files.some((f) => f.mimeType.startsWith("video")) && <IconBtn title="Choose custom thumbnail" onClick={() => setThumbFor(g.key)}><ImageIcon className="h-3.5 w-3.5" /></IconBtn>}
                        <IconBtn title="Remove" onClick={() => removeGroup(g.key)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                      </div>
                    </div>
                    <div className="space-y-1 p-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ad name {cfg.overrides[g.key] && Object.keys(cfg.overrides[g.key]).length > 0 && <span className="text-brand-600">· edited</span>}</p>
                      <p className="break-all font-mono text-xs leading-snug text-slate-700">{nameFor(g, i)}</p>
                      {g.thumbnailFileId && <p className="text-xs text-emerald-600">Custom thumbnail set</p>}
                      <PlacementChips ratios={g.files.map((f) => f.ratio)} />
                      {g.files.length > 1 && <p className="pt-1 text-xs text-slate-500">1 ad · {g.files.length} sizes{textVariants(cfg, g) > 1 ? ` · ${textVariants(cfg, g)} texts` : ""}</p>}
                      <div className="pt-1">
                        {scores[g.key] === "busy" ? <span className="text-xs text-slate-500">Scoring…</span>
                          : scores[g.key] ? <ScorePill s={scores[g.key] as ScoreResult} onClick={() => setScoreOpen(g.key)} />
                            : <button onClick={() => scoreGroup(g)} disabled={!clientId} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline disabled:text-slate-400"><Gauge className="h-3 w-3" /> Pre-score</button>}
                      </div>
                    </div>
                  </div>
                ))}
                {cfg.posts.map((p) => (
                  <div key={p.objectStoryId} className="relative flex min-h-[220px] flex-col justify-between rounded-2xl bg-slate-50 p-4 ring-1 ring-brand-100">
                    <MessagesSquare className="h-6 w-6 text-brand-600" />
                    <div><p className="text-xs font-semibold uppercase text-slate-400">Existing post</p><p className="break-all text-xs font-medium">{p.label}</p><p className="text-xs text-slate-500">{p.objectStoryId}</p></div>
                    <button aria-label={`Remove post ${p.label}`} onClick={() => set({ posts: cfg.posts.filter((x) => x.objectStoryId !== p.objectStoryId) })} className="absolute right-2 top-2 text-slate-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            ) : (
              <TableMode cfg={cfg} nameFor={nameFor} setOverride={setOverride} removeGroup={removeGroup} />
            )}
          </div>
        </Card>
      </div>

      {/* bottom action bar */}
      <div className="launch-actions z-30 mt-5 border-t border-slate-200 bg-surface px-3 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto basis-full text-sm text-slate-600 xl:flex-1">
            {problems.length ? <span className="text-amber-700">{problems.join(" · ")}</span> : <>Ready: <b className="text-slate-800">{adsTotal} ads</b> as <b className="text-slate-800">{cfg.goLiveAt ? `On, scheduled ${new Date(cfg.goLiveAt).toLocaleString()}` : cfg.status === "ACTIVE" ? "Active" : "Paused"}</b>{ratioGaps > 0 && <span className="ml-2 text-amber-700">· {ratioGaps} creative{ratioGaps > 1 ? "s" : ""} missing a ratio</span>}</>}
          </p>
          <Button onClick={() => setPreview(true)} disabled={!cfg.groups.length}><Eye className="h-4 w-4" /> Preview</Button>
          <Button onClick={() => save()} loading={saving} disabled={locked}><Save className="h-4 w-4" /> Save draft</Button>
          <Button onClick={() => setSchedule(true)} disabled={locked || problems.length > 0}><CalendarClock className="h-4 w-4" /> Schedule</Button>
          <Button variant="primary" onClick={() => setConfirm(true)} disabled={locked || problems.length > 0}><Send className="h-4 w-4" /> Launch {adsTotal || ""} {adsTotal === 1 ? "ad" : "ads"}</Button>
        </div>
      </div>

      <DrivePicker open={picker} onClose={() => setPicker(false)} onPick={addFiles} startFolder={client?.drive_folder_id ? { id: client.drive_folder_id, name: client.drive_folder_name } : null} />
      <Modal open={!!scoreOpen && typeof scores[scoreOpen] === "object"} onClose={() => setScoreOpen(null)} wide
        title={`Pre-launch score · ${cfg.groups.find((g) => g.key === scoreOpen)?.baseName || ""}`}
        footer={<><Button onClick={() => { const g = cfg.groups.find((x) => x.key === scoreOpen); if (g) scoreGroup(g); setScoreOpen(null); }}>Score again</Button><Button variant="primary" onClick={() => setScoreOpen(null)}>Close</Button></>}>
        {scoreOpen && typeof scores[scoreOpen] === "object" && <ScoreView s={scores[scoreOpen] as ScoreResult} />}
        <p className="mt-4 text-xs text-slate-500">Based on this client&apos;s analysed winners and losers. <Link href="/analysis" className="text-brand-600 hover:underline">Open creative analysis</Link></p>
      </Modal>
      <DrivePicker open={!!thumbFor} single imagesOnly onClose={() => setThumbFor(null)} startFolder={client?.drive_folder_id ? { id: client.drive_folder_id, name: client.drive_folder_name } : null}
        onPick={(f) => { set({ groups: cfg.groups.map((g) => (g.key === thumbFor ? { ...g, thumbnailFileId: f[0].id } : g)) }); toast("Thumbnail set"); }} />
      <PostsPicker open={postsOpen} onClose={() => setPostsOpen(false)} pageId={cfg.pageId} onPick={(posts) => set({ posts: [...cfg.posts, ...posts.filter((p) => !cfg.posts.some((x) => x.objectStoryId === p.objectStoryId))] })} />
      <EditAd open={!!editKey} cfg={cfg} groupKey={editKey} onClose={() => setEditKey(null)} onSave={(o) => { setOverride(editKey!, o); setEditKey(null); }} />
      <PreviewModal open={preview} onClose={() => setPreview(false)} cfg={cfg} pageName={pages.data?.data.find((p) => p.id === cfg.pageId)?.name || client?.page_name || ""} nameFor={nameFor} save={save} />
      <ScheduleModal open={schedule} onClose={() => setSchedule(false)} onSchedule={async (iso) => {
        const id = await save(true);
        await api(`/api/batches/${id}`, { method: "PATCH", body: { scheduled_at: iso } });
        setBatchStatus(iso ? "scheduled" : "draft"); setSchedule(false); toast(iso ? `Scheduled for ${new Date(iso).toLocaleString()}` : "Schedule removed");
      }} />
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Launch this batch?" footer={<><Button onClick={() => setConfirm(false)}>Cancel</Button><Button variant="primary" onClick={async () => { setConfirm(false); await save(true); setLaunching(true); }}><Send className="h-4 w-4" /> Launch now</Button></>}>
        <ul className="space-y-1.5 text-sm">
          <li><b>{adsTotal}</b> {adsTotal === 1 ? "ad" : "ads"} will be created in <b>{cfg.adsets.length}</b> {cfg.adsets.length === 1 ? "ad set" : "ad sets"}: {cfg.adsets.map((a) => a.name).join(", ")}</li>
          <li>Status: <b>{cfg.goLiveAt ? `On (Active), scheduled to start ${new Date(cfg.goLiveAt).toLocaleString()}` : cfg.status === "ACTIVE" ? "Active (will start spending)" : "Paused (review in Ads Manager first)"}</b></li>
          <li>Advantage+ creative enhancements: <b>{!cfg.sendEnhancements ? "Meta defaults" : Object.values(cfg.enhancements).some(Boolean) ? "Some on" : "All off"}</b></li>
          <li>Primary text variations: {cfg.copy.bodies.filter(Boolean).length} · Headlines: {cfg.copy.titles.filter(Boolean).length}</li>
        </ul>
      </Modal>
      <LaunchProgress batchId={batchId} start={launching} onClose={() => { setLaunching(false); router.push(`/batches/${batchId}`); }} onFinished={(p) => {
        setBatchStatus(p.status); toast(p.errors ? `Finished with ${p.errors} ${p.errors === 1 ? "error" : "errors"}` : `All ${p.done} ads created`, p.errors ? "err" : "ok");
      }} />
    </div>
  );
}

const IconBtn = (p: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button {...p} aria-label={p.title} className="grid size-9 pointer-coarse:size-11 place-items-center rounded-md bg-surface/95 text-slate-700 shadow hover:bg-surface hover:text-brand-600" />;

function MultiText({ label, values, onChange, multiline, max, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; multiline?: boolean; max: number; placeholder?: string }) {
  const list = values.length ? values : [""];
  return (
    <div>
      <Label hint={list.length > 1 ? `${list.length} variations` : undefined}>{label}</Label>
      <div className="space-y-2">
        {list.map((v, i) => (
          <div key={i} className="flex gap-1.5">
            {multiline ? <Textarea aria-label={`${label} ${i + 1}`} value={v} placeholder={placeholder} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} />
              : <Input aria-label={`${label} ${i + 1}`} value={v} placeholder={placeholder} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} />}
            {list.length > 1 && <button aria-label={`Remove ${label} variation ${i + 1}`} className="self-start p-2 text-slate-400 hover:text-red-600" onClick={() => onChange(list.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>}
          </div>
        ))}
      </div>
      {list.length < max && <button className="mt-1.5 text-xs font-medium text-brand-600 hover:underline" onClick={() => onChange([...list, ""])}>+ Add {label.toLowerCase()} variation</button>}
    </div>
  );
}

function CopyCard({ cfg, setCopy, copySets, clientId, reloadSets }: { cfg: BatchConfig; setCopy: (p: Partial<BatchConfig["copy"]>) => void; copySets: any[]; clientId: string; reloadSets: () => void }) {
  const toast = useToast();
  const [saveOpen, setSaveOpen] = useState(false);
  const [name, setName] = useState("");
  return (
    <Card icon={<Type className="h-4 w-4" />} title="Ad copy" actions={<>
      <div className="w-[170px]"><Select aria-label="Load copy set" className="h-8 py-0! pl-3! text-xs" value="" onChange={(e) => {
        const s = copySets.find((x) => x.id === e.target.value);
        if (s) { setCopy({ bodies: s.bodies.length ? s.bodies : [""], titles: s.titles.length ? s.titles : [""], descriptions: s.descriptions }); toast(`Loaded “${s.name}”`); }
      }}>
        <option value="">Load copy set…</option>
        {copySets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </Select></div>
      <Button size="sm" onClick={() => setSaveOpen(true)}>Save</Button>
    </>}>
      <div className="space-y-4">
        <MultiText label="Primary text" values={cfg.copy.bodies} onChange={(bodies) => setCopy({ bodies })} multiline max={5} placeholder="What the ad says above the creative" />
        <MultiText label="Headline" values={cfg.copy.titles} onChange={(titles) => setCopy({ titles })} max={5} placeholder="Short and punchy" />
        <MultiText label="Description" values={cfg.copy.descriptions} onChange={(descriptions) => setCopy({ descriptions })} max={5} placeholder="Optional" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="launch-call-to-action">Call to action</Label><Select id="launch-call-to-action" value={cfg.copy.cta} onChange={(e) => setCopy({ cta: e.target.value })}>{CTAS.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}</Select></div>
          <div><Label htmlFor="launch-display-link">Display link</Label><Input id="launch-display-link" value={cfg.copy.displayLink || ""} onChange={(e) => setCopy({ displayLink: e.target.value })} placeholder="optional" /></div>
        </div>
        <div><Label htmlFor="launch-website-link">Website link</Label><Input id="launch-website-link" value={cfg.copy.link} onChange={(e) => setCopy({ link: e.target.value })} placeholder="https://…" /></div>
        <div><Label htmlFor="launch-url-parameters-utm" hint="tokens: {adset} {filename} {client} {date} · Meta: {{ad.name}}">URL parameters (UTM)</Label><Input id="launch-url-parameters-utm" value={cfg.copy.utm || ""} onChange={(e) => setCopy({ utm: e.target.value })} /></div>
      </div>
      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Save as copy set" footer={<><Button onClick={() => setSaveOpen(false)}>Cancel</Button><Button variant="primary" onClick={async () => {
        try {
          await api("/api/copysets", { method: "POST", body: { name, client_id: clientId || null, bodies: cfg.copy.bodies.filter(Boolean), titles: cfg.copy.titles.filter(Boolean), descriptions: cfg.copy.descriptions.filter(Boolean) } });
          toast("Copy set saved"); setSaveOpen(false); reloadSets();
        } catch (e: any) { toast(e.message, "err"); }
      }}>Save</Button></>}>
        <Label htmlFor="launch-name">Name</Label><Input id="launch-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Black Friday – Angle A" />
        <p className="mt-2 text-xs text-slate-500">{clientId ? "Saved for this client." : "Saved for all clients."}</p>
      </Modal>
    </Card>
  );
}

function SettingsCard({ cfg, set, firstName }: { cfg: BatchConfig; set: (p: Partial<BatchConfig>) => void; firstName: string }) {
  const [showEnh, setShowEnh] = useState(false);
  const offCount = ENHANCEMENTS.filter((e) => !cfg.enhancements[e.key]).length;
  return (
    <Card icon={<SlidersHorizontal className="h-4 w-4" />} title="Launch settings">
      <div className="space-y-4">
        <div>
          <Label htmlFor="launch-ad-naming" hint={firstName && <span className="font-mono">→ {firstName}</span>}>Ad naming</Label>
          <Input id="launch-ad-naming" value={cfg.naming} onChange={(e) => set({ naming: e.target.value })} className="font-mono text-xs" />
          <div className="mt-1.5 flex flex-wrap gap-1">
            {NAMING_TOKENS.map((t) => <button key={t.token} title={t.help} onClick={() => set({ naming: `${cfg.naming}${cfg.naming.endsWith("_") || !cfg.naming ? "" : "_"}${t.token}` })} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600 transition hover:bg-brand-50 hover:text-brand-700">{t.token}</button>)}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Label>Launch ads as</Label>
            <Segmented value={cfg.goLiveAt ? ("" as any) : cfg.status} onChange={(s) => set({ status: s, goLiveAt: null })} options={[{ value: "PAUSED", label: "Paused" }, { value: "ACTIVE", label: "Active" }]} />
          </div>
          <div>
            <Label htmlFor="launch-schedule-start" hint="Ads start at this time">Schedule start</Label>
            <Input id="launch-schedule-start" type="datetime-local" className="w-[210px]" value={cfg.goLiveAt ? toLocal(cfg.goLiveAt) : ""} onChange={(e) => set({ goLiveAt: e.target.value ? new Date(e.target.value).toISOString() : null })} />
          </div>
        </div>
        <div className="rounded-xl bg-slate-50/80 p-4 ring-1 ring-slate-200/70">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-sm font-semibold">Advantage+ creative enhancements</p><p className="text-xs text-slate-500">{!cfg.sendEnhancements ? "Not sent, Meta's defaults apply" : `${offCount} of ${ENHANCEMENTS.length} locked OFF`}</p></div>
            <Button size="sm" onClick={() => setShowEnh(!showEnh)}>{showEnh ? "Hide" : "Edit"}</Button>
          </div>
          {showEnh && (
            <div className="mt-3 space-y-2">
              <Toggle checked={cfg.sendEnhancements} onChange={(v) => set({ sendEnhancements: v })} label={<span className="text-xs">Send these settings to Meta</span>} />
              <div className="flex gap-2"><Button size="sm" onClick={() => set({ enhancements: {} })}>All off</Button><Button size="sm" onClick={() => set({ enhancements: Object.fromEntries(ENHANCEMENTS.map((e) => [e.key, true])) })}>All on</Button></div>
              <div className="grid gap-x-3 sm:grid-cols-2 gap-y-1.5">
                {ENHANCEMENTS.map((e) => <Toggle key={e.key} checked={!!cfg.enhancements[e.key]} onChange={(v) => set({ enhancements: { ...cfg.enhancements, [e.key]: v } })} label={<span className="text-xs">{e.label}</span>} />)}
              </div>
            </div>
          )}
        </div>
        <Toggle checked={cfg.multiAdvertiser} onChange={(v) => set({ multiAdvertiser: v })} label={<span className="text-sm">Allow multi-advertiser ads</span>} />
      </div>
    </Card>
  );
}
const toLocal = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

function TableMode({ cfg, nameFor, setOverride, removeGroup }: { cfg: BatchConfig; nameFor: (g: CreativeGroup, i: number) => string; setOverride: (k: string, o: Override) => void; removeGroup: (k: string) => void }) {
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[900px] text-sm">
        <thead><tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="p-2">Creative</th><th className="p-2">Ad name</th><th className="p-2">Primary text (override)</th><th className="p-2">Headline (override)</th><th className="p-2">Link (override)</th><th /></tr></thead>
        <tbody>
          {cfg.groups.map((g, i) => {
            const o = cfg.overrides[g.key] || {};
            return (
              <tr key={g.key} className="border-b border-slate-100 align-top">
                <td className="p-2"><div className="flex gap-1">{g.files.map((f) => <img key={f.id} src={thumb(f.id)} alt="" className="h-12 w-10 rounded object-cover" />)}</div></td>
                <td className="p-2"><Input aria-label={`Ad name for creative ${i + 1}`} className="font-mono text-xs" value={o.adName ?? ""} placeholder={nameFor(g, i)} onChange={(e) => setOverride(g.key, { adName: e.target.value })} /></td>
                <td className="p-2"><Textarea aria-label={`Primary text for creative ${i + 1}`} className="min-h-[38px] text-xs" value={o.bodies?.[0] ?? ""} placeholder={cfg.copy.bodies[0]} onChange={(e) => setOverride(g.key, { bodies: e.target.value ? [e.target.value] : [] })} /></td>
                <td className="p-2"><Input aria-label={`Headline for creative ${i + 1}`} className="text-xs" value={o.titles?.[0] ?? ""} placeholder={cfg.copy.titles[0]} onChange={(e) => setOverride(g.key, { titles: e.target.value ? [e.target.value] : [] })} /></td>
                <td className="p-2"><Input aria-label={`Link for creative ${i + 1}`} className="text-xs" value={o.link ?? ""} placeholder={cfg.copy.link} onChange={(e) => setOverride(g.key, { link: e.target.value })} /></td>
                <td className="p-2"><button aria-label={`Remove creative ${i + 1}`} onClick={() => removeGroup(g.key)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">Leave a field empty to use the batch copy. Overrides apply to this ad in every selected ad set.</p>
    </div>
  );
}

function EditAd({ open, cfg, groupKey, onClose, onSave }: { open: boolean; cfg: BatchConfig; groupKey: string | null; onClose: () => void; onSave: (o: Override) => void }) {
  const [o, setO] = useState<Override>({});
  useEffect(() => { if (groupKey) setO(cfg.overrides[groupKey] || {}); }, [groupKey, cfg.overrides]);
  return (
    <Modal open={open} onClose={onClose} title="Edit this ad" footer={<><Button onClick={() => onSave({ adName: "", bodies: [], titles: [], link: "", cta: "" })}>Reset to batch copy</Button><Button variant="primary" onClick={() => onSave(o)}>Save</Button></>}>
      <div className="space-y-3">
        <div><Label htmlFor="launch-ad-name">Ad name</Label><Input id="launch-ad-name" value={o.adName || ""} onChange={(e) => setO({ ...o, adName: e.target.value })} placeholder="Leave empty to use the naming template" /></div>
        <MultiText label="Primary text" values={o.bodies || []} onChange={(bodies) => setO({ ...o, bodies: bodies.filter((b, i) => b || i === 0) })} multiline max={5} placeholder={cfg.copy.bodies[0]} />
        <MultiText label="Headline" values={o.titles || []} onChange={(titles) => setO({ ...o, titles })} max={5} placeholder={cfg.copy.titles[0]} />
        <div><Label htmlFor="launch-website-link-edit">Website link</Label><Input id="launch-website-link-edit" value={o.link || ""} onChange={(e) => setO({ ...o, link: e.target.value })} placeholder={cfg.copy.link} /></div>
        <div><Label htmlFor="launch-call-to-action-edit">Call to action</Label><Select id="launch-call-to-action-edit" value={o.cta || ""} onChange={(e) => setO({ ...o, cta: e.target.value })}><option value="">Same as batch</option>{CTAS.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}</Select></div>
      </div>
    </Modal>
  );
}

function PreviewModal({ open, onClose, cfg, pageName, nameFor, save }: { open: boolean; onClose: () => void; cfg: BatchConfig; pageName: string; nameFor: (g: CreativeGroup, i: number) => string; save: (silent?: boolean) => Promise<string> }) {
  const [i, setI] = useState(0);
  const [bodyIdx, setBodyIdx] = useState(0);
  const [share, setShare] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (open) { setI(0); setShare(""); } }, [open]);
  const g = cfg.groups[i];
  if (!g) return null;
  const o = cfg.overrides[g.key] || {};
  const bodies = (o.bodies?.length ? o.bodies : cfg.copy.bodies).filter(Boolean);
  const titles = (o.titles?.length ? o.titles : cfg.copy.titles).filter(Boolean);
  const files = g.files.map((f) => ({ id: f.id, ratio: f.ratio, video: f.mimeType.startsWith("video") }));
  const props = { page: pageName, body: bodies[bodyIdx % Math.max(1, bodies.length)] || "", title: titles[0], desc: cfg.copy.descriptions[0], cta: o.cta || cfg.copy.cta, link: o.link || cfg.copy.link, thumb };
  return (
    <Modal open={open} onClose={onClose} wide="xl" title={`Preview · ad ${i + 1} of ${cfg.groups.length}`} footer={<>
      {share ? <div className="mr-auto flex max-w-full items-center gap-2 text-sm"><Link2 className="h-4 w-4 text-brand-600" /><input aria-label="Client preview link" readOnly value={share} className="w-96 rounded border border-slate-200 px-2 py-1 text-xs" onFocus={(e) => e.target.select()} /><Button size="sm" onClick={() => { navigator.clipboard.writeText(share); toast("Link copied"); }}>Copy</Button></div>
        : <Button className="mr-auto max-sm:w-full" loading={busy} onClick={async () => { setBusy(true); try { const id = await save(true); const r = await api(`/api/batches/${id}/share`, { method: "POST" }); setShare(`${location.origin}/share/${r.token}`); } catch (e: any) { toast(e.message, "err"); } finally { setBusy(false); } }}><Share2 className="h-4 w-4" /> Share with client</Button>}
      <Button disabled={i === 0} onClick={() => setI(i - 1)}>Previous</Button>
      <Button variant="primary" disabled={i >= cfg.groups.length - 1} onClick={() => setI(i + 1)}>Next</Button>
    </>}>
      <p className="mb-1 font-mono text-xs text-slate-500">{nameFor(g, i)}</p>
      {bodies.length > 1 && <div className="mb-3 flex gap-1">{bodies.map((_, k) => <button key={k} onClick={() => setBodyIdx(k)} className={cx("rounded px-2 py-0.5 text-xs", bodyIdx === k ? "bg-action text-white" : "bg-slate-100")}>Text {k + 1}</button>)}</div>}
      <div className="flex flex-wrap items-start justify-center gap-8 rounded-xl bg-slate-50 p-2 sm:p-6">
        <div><p className="mb-2 text-center text-xs font-semibold text-slate-500">Feed</p><FeedMock {...props} file={pickFile(files, "feed")} /></div>
        <div><p className="mb-2 text-center text-xs font-semibold text-slate-500">Stories & Reels</p><StoryMock {...props} file={pickFile(files, "story")} /></div>
      </div>
      <div className="mt-4 rounded-xl ring-1 ring-slate-200">
        <p className="border-b border-slate-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Placement check · this ad has {g.files.map((f) => f.ratio.replace("x", ":")).join(" + ")}</p>
        {placementChecks(g.files.map((f) => f.ratio)).map((c) => (
          <div key={c.key} className="flex items-start gap-3 border-b border-slate-50 px-4 py-2 text-sm last:border-0">
            <span className={cx("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold", c.ok ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800")}>{c.ok ? "✓" : "!"}</span>
            <div className="min-w-0 flex-1"><p className="font-medium text-slate-800">{c.label} <span className="font-normal text-slate-400">· ideal {c.ideal}</span></p><p className="text-xs text-slate-500">{c.note}</p></div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">A close approximation. After launch, the batch page shows Meta&apos;s own preview for each ad.</p>
    </Modal>
  );
}

function ScheduleModal({ open, onClose, onSchedule }: { open: boolean; onClose: () => void; onSchedule: (iso: string | null) => Promise<void> }) {
  const [at, setAt] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Schedule this launch" footer={<><Button onClick={() => onSchedule(null)}>Remove schedule</Button><Button variant="primary" loading={busy} disabled={!at} onClick={async () => { setBusy(true); try { await onSchedule(new Date(at).toISOString()); } finally { setBusy(false); } }}>Schedule</Button></>}>
      <p className="mb-3 text-sm text-slate-500">The app will upload and create the ads automatically at this time (needs the scheduler from the setup guide). To create ads now but start spending later, use “Go live at” instead.</p>
      <Label htmlFor="launch-launch-at">Launch at</Label><Input id="launch-launch-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
    </Modal>
  );
}

// Per-creative check: does every placement get the right shape?
function PlacementChips({ ratios }: { ratios: string[] }) {
  const checks = placementChecks(ratios).slice(0, 2);
  return (
    <div className="flex flex-wrap gap-1 pt-1">
      {checks.map((c) => (
        <span key={c.key} title={`${c.label} (ideal ${c.ideal}): ${c.note}`} className={cx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ring-1", c.ok ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : "bg-amber-50 text-amber-800 ring-amber-200")}>
          {c.ok ? "✓" : "!"} {c.label} {c.uses ? c.uses.replace("x", ":") : ""}
        </span>
      ))}
    </div>
  );
}
