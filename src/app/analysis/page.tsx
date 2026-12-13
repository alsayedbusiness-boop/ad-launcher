"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChartColumn, CheckCircle2, FolderOpen, Gauge, ImageIcon, Lightbulb, RefreshCw, ScanSearch, ThumbsDown, ThumbsUp, Trash2, Video, XCircle } from "lucide-react";
import { api, Button, Card, cx, Empty, ErrorBox, Input, Label, Modal, PageHeader, Segmented, Select, Spinner, Textarea, useApi, useStored, useToast } from "@/components/ui";
import { DrivePicker, type DriveItem } from "@/components/drive-picker";
import { List, ScoreView, type ScoreResult } from "@/components/score";
import { derive, emptyRaw, addRaw, fmtMetric, METRIC, RAW_KEYS, type Raw } from "@/lib/metrics";

const PRESETS = [["last_7d", "Last 7 days"], ["last_14d", "Last 14 days"], ["last_30d", "Last 30 days"], ["this_month", "This month"], ["last_month", "Last month"], ["maximum", "Last 90 days"]];
type Verdict = "winner" | "loser" | "average";
type Row = Record<string, any> & { id: string; name: string };
type Stored = {
  name: string; verdict: Verdict; kind?: string; thumb?: string; at: string; metrics: Record<string, number>; period?: string;
  summary: string; format: string; hook: string; angle: string; tags: string[]; why: string[]; keep: string[]; iterate: string[];
};
type Memory = { notes: string; items: Record<string, Stored>; playbook?: any; ready: boolean };

// Same rule as the server (lib/ai.ts classify): ROAS if tracked, else cost per result, else link CTR.
function classify(r: Row, avg: Record<string, number>, minSpend: number): Verdict | null {
  if ((r.spend || 0) < minSpend) return null;
  if (avg.roas > 0) return r.roas >= avg.roas * 1.2 ? "winner" : r.roas <= avg.roas * 0.7 ? "loser" : "average";
  if (avg.cpa > 0) {
    if (!r.results) return r.spend >= avg.cpa * 1.5 ? "loser" : null;
    return r.cpa <= avg.cpa * 0.8 ? "winner" : r.cpa >= avg.cpa * 1.4 ? "loser" : "average";
  }
  if (avg.ctrLink > 0) return r.ctrLink >= avg.ctrLink * 1.3 ? "winner" : r.ctrLink <= avg.ctrLink * 0.7 ? "loser" : "average";
  return null;
}

const VERDICT = {
  winner: { label: "Winner", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200", Icon: ThumbsUp },
  loser: { label: "Loser", cls: "bg-red-50 text-red-800 ring-red-200", Icon: ThumbsDown },
  average: { label: "Average", cls: "bg-slate-100 text-slate-700 ring-slate-200", Icon: Gauge },
};
const VerdictTag = ({ v }: { v: Verdict }) => {
  const t = VERDICT[v];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1", t.cls)}><t.Icon className="h-3 w-3" />{t.label}</span>;
};

export default function Analysis() {
  const toast = useToast();
  const clients = useApi<{ data: any[] }>("/api/clients");
  const [client, setClient] = useStored("report.client", "");
  const [preset, setPreset] = useStored("analysis.preset", "last_30d");
  const [minSpend, setMinSpend] = useStored("analysis.minSpend", 20);
  const [tab, setTab] = useState<"winner" | "loser" | "average">("winner");
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null);
  const [open, setOpen] = useState<Stored | null>(null);
  const [notes, setNotes] = useState("");
  const [pbBusy, setPbBusy] = useState(false);
  const [scoring, setScoring] = useState(false);
  useEffect(() => {
    const list = clients.data?.data || [];
    if (list.length && !list.some((c) => c.id === client)) setClient(list[0].id);
  }, [clients.data, client]); // eslint-disable-line react-hooks/exhaustive-deps
  const cl = clients.data?.data.find((c) => c.id === client);

  const mem = useApi<Memory>(client ? `/api/analysis?client=${client}` : null, [client]);
  useEffect(() => { setNotes(mem.data?.notes || ""); }, [mem.data?.notes]);
  const report = useApi<{ data: Row[]; currency: string }>(client ? `/api/reports?client=${client}&preset=${preset}&group=creative` : null, [client, preset]);
  const cur = report.data?.currency || "";
  const rows = report.data?.data || [];

  // Account average over every creative in the period.
  const avg = useMemo(() => {
    const raw = rows.reduce((s, r) => addRaw(s, Object.fromEntries(RAW_KEYS.map((k) => [k, r[k] || 0])) as Raw), emptyRaw());
    return derive(raw);
  }, [rows]);
  const classified = useMemo(() => rows.map((r) => ({ r, v: classify(r, avg, minSpend) })).filter((x) => x.v) as { r: Row; v: Verdict }[], [rows, avg, minSpend]);
  const counts = { winner: 0, loser: 0, average: 0 } as Record<Verdict, number>;
  classified.forEach((x) => counts[x.v]++);
  const list = classified.filter((x) => x.v === tab).sort((a, b) => b.r.spend - a.r.spend);
  const items = mem.data?.items || {};
  const analysed = Object.values(items).sort((a, b) => b.at.localeCompare(a.at));
  const period = PRESETS.find((p) => p[0] === preset)?.[1];
  const main = avg.roas > 0 ? "roas" : avg.cpa > 0 ? "cpa" : "ctrLink";

  const analyse = async (r: Row, v: Verdict) => {
    setBusy((b) => ({ ...b, [r.name]: true }));
    try {
      const res = await api<Stored>("/api/analysis/creative", { method: "POST", body: { client, row: r, verdict: v, average: avg, currency: cur, period } });
      mem.setData((m) => (m ? { ...m, items: { ...m.items, [r.name]: res } } : m));
      return res;
    } catch (e: any) { toast(`${r.name}: ${e.message}`, "err"); } finally { setBusy((b) => ({ ...b, [r.name]: false })); }
  };
  const analyseAll = async () => {
    const todo = classified.filter((x) => x.v !== "average" && !items[x.r.name]);
    if (!todo.length) return toast("All winners and losers are already analysed");
    setBulk({ done: 0, total: todo.length });
    // Two at a time keeps it quick without hitting rate limits.
    for (let i = 0; i < todo.length; i += 2) {
      await Promise.all(todo.slice(i, i + 2).map((x) => analyse(x.r, x.v)));
      setBulk({ done: Math.min(i + 2, todo.length), total: todo.length });
    }
    setBulk(null);
    toast("Analyses saved to this client's memory");
  };
  const remove = async (name: string) => {
    await api(`/api/analysis/creative?client=${client}&name=${encodeURIComponent(name)}`, { method: "DELETE" });
    mem.setData((m) => { if (!m) return m; const it = { ...m.items }; delete it[name]; return { ...m, items: it }; });
    setOpen(null);
  };
  const saveNotes = async () => { await api("/api/analysis", { method: "PUT", body: { client, notes } }); mem.setData((m) => (m ? { ...m, notes } : m)); toast("Notes saved"); };
  const rebuild = async () => {
    setPbBusy(true);
    try { const pb = await api("/api/analysis/playbook", { method: "POST", body: { client } }); mem.setData((m) => (m ? { ...m, playbook: pb } : m)); toast("Playbook updated"); }
    catch (e: any) { toast(e.message, "err"); } finally { setPbBusy(false); }
  };
  const pb = mem.data?.playbook;
  const stale = pb && pb.basedOn !== analysed.length;

  if (clients.error) return <ErrorBox>{clients.error}</ErrorBox>;
  if (clients.loading && !clients.data) return <Spinner />;
  if (!clients.data?.data.length) return (
    <>
      <PageHeader title="Creative analysis" />
      <Card><Empty title="Add a client first" icon={<ScanSearch size={32} />}>
        <p>Choose a client to compare creatives against past results.</p>
        <Link className="btn btn-primary mt-4" href="/clients">Set up clients</Link>
      </Empty></Card>
    </>
  );

  return (
    <div>
      <PageHeader title="Creative analysis" subtitle="Review past results and score new creatives before launch" actions={<>
        <Select aria-label="Client" value={client} onChange={(e) => setClient(e.target.value)} className="sm:w-52">{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label="Reporting period" value={preset} onChange={(e) => setPreset(e.target.value)} className="sm:w-40">{PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Button variant="primary" onClick={() => setScoring(true)} disabled={!client}><ScanSearch className="h-4 w-4" /> Score creative</Button>
      </>} />
      {mem.data && !mem.data.ready && <ErrorBox>Claude is not connected yet. Add ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables, then redeploy.</ErrorBox>}
      <ErrorBox>{mem.error}</ErrorBox>

      {/* Playbook = the client's memory */}
      <Card className="mb-6" icon={<BookOpen className="h-4 w-4" />} title={<span>Playbook {pb && <span className="ml-2 text-xs font-normal text-slate-500">from {pb.basedOn} creatives · {new Date(pb.at).toLocaleDateString()}</span>}</span>}
        actions={<Button size="sm" onClick={rebuild} loading={pbBusy} disabled={!analysed.length}><RefreshCw className="h-3.5 w-3.5" /> {pb ? (stale ? "Update with new analyses" : "Rebuild") : "Build playbook"}</Button>}>
        {!pb ? (
          <p className="text-sm text-slate-500">{analysed.length ? "Build the playbook to turn the analyses below into patterns and a checklist." : "Analyse winners and losers below first. The playbook then sums up what works for this client."}</p>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-slate-700">{pb.summary}</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Patterns title="What wins" icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />} items={pb.winning} />
              <Patterns title="What loses" icon={<XCircle className="h-4 w-4 text-red-500" />} items={pb.losing} />
              <List title="Checklist for new creatives" icon={<CheckCircle2 className="h-4 w-4 text-brand-600" />} items={pb.checklist} />
              <List title="Avoid" icon={<XCircle className="h-4 w-4 text-slate-500" />} items={pb.avoid} />
            </div>
            <List title="Test next" icon={<Lightbulb className="h-4 w-4 text-amber-500" />} items={pb.nextTests} />
          </div>
        )}
        <div className="mt-4 border-t border-slate-100 pt-4">
          <Label htmlFor="analysis-client-notes" hint="Product, audience, offer, brand rules. Claude reads this with every analysis and score.">Client notes</Label>
          <Textarea id="analysis-client-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Sells storage boxes to small webshops. Main offer: free shipping over €50. Never show competitors." />
          <div className="mt-2 flex justify-end"><Button size="sm" onClick={saveNotes} disabled={notes === (mem.data?.notes || "")}>Save notes</Button></div>
        </div>
      </Card>

      {/* Winners & losers from the numbers */}
      <Card className="mb-6" icon={<ChartColumn className="h-4 w-4" />} title="Winners and losers"
        actions={<div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Min. spend</span>
          <Input aria-label="Minimum spend" type="number" value={minSpend} onChange={(e) => setMinSpend(Number(e.target.value) || 0)} className="h-8 w-20! py-0! text-sm" />
          <Button size="sm" variant="primary" onClick={analyseAll} loading={!!bulk} disabled={!classified.length}>
            <ScanSearch className="h-3.5 w-3.5" /> {bulk ? `Analysing ${bulk.done}/${bulk.total}` : "Analyse new creatives"}
          </Button>
        </div>}>
        <p className="mb-3 text-sm text-slate-500">
          {main === "roas" ? <>Winner: ROAS ≥ 1.2× the account average ({fmtMetric("roas", avg.roas, cur)}). Loser: ≤ 0.7×.</>
            : main === "cpa" ? <>Winner: CPA ≤ 0.8× the account average ({fmtMetric("cpa", avg.cpa, cur)}). Loser: ≥ 1.4×, or no results after 1.5× the average CPA.</>
              : <>No conversions tracked: judged on link CTR against the average ({fmtMetric("ctrLink", avg.ctrLink, cur)}).</>}
          {" "}Only creatives with at least {fmtMetric("spend", minSpend, cur)} spend count.
        </p>
        <div className="mb-4"><Segmented value={tab} onChange={setTab} options={(["winner", "loser", "average"] as Verdict[]).map((v) => ({ value: v, label: `${VERDICT[v].label}s (${counts[v]})` }))} /></div>
        <ErrorBox>{report.error}</ErrorBox>
        {report.loading && !report.data ? <Spinner /> : !list.length ? <Empty title={`No ${tab}s in this period`}>Try a longer period or a lower minimum spend.</Empty> : (
          <div className="creative-grid">
            {list.map(({ r, v }) => {
              const a = items[r.name];
              return (
                <div key={r.name} className="panel flex flex-col overflow-hidden">
                  <div className="relative aspect-[4/5] bg-slate-100">
                    {(r.thumb || r.image) ? <img src={r.thumb || r.image} alt="" className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center text-slate-400"><ImageIcon /></div>}
                    <span className="absolute left-2 top-2"><VerdictTag v={v} /></span>
                    {(r.kind === "video" || r.kind === "mixed") && <span className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"><Video className="h-3.5 w-3.5" /></span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <p className="line-clamp-2 text-[0.9375rem] font-semibold tracking-tight" title={r.name}>{r.name}</p>
                    <div className="mb-auto grid grid-cols-2 gap-2 text-[0.8125rem] text-slate-500 [&_b]:block [&_b]:font-semibold">
                      <span>Spend <b className="text-slate-900">{fmtMetric("spend", r.spend, cur)}</b></span>
                      <span>{main === "roas" ? "ROAS" : main === "cpa" ? "CPA" : "CTR"} <b className="text-slate-900">{fmtMetric(main, r[main], cur)}</b></span>
                      {r.hookRate > 0 && <span>Hook <b className="text-slate-900">{fmtMetric("hookRate", r.hookRate)}</b></span>}
                      <span>CTR <b className="text-slate-900">{fmtMetric("ctrLink", r.ctrLink)}</b></span>
                    </div>
                    {a ? (
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" onClick={() => setOpen(a)}>View analysis</Button>
                        <Button size="sm" onClick={() => analyse(r, v)} loading={busy[r.name]} title="Analyse again"><RefreshCw className="h-3.5 w-3.5" /></Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="secondary" className="w-full" loading={busy[r.name]} onClick={async () => { const x = await analyse(r, v); if (x) setOpen(x); }}><ScanSearch className="h-3.5 w-3.5" /> Analyse</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Everything remembered */}
      <Card icon={<ChartColumn className="h-4 w-4" />} title={`Saved analyses (${analysed.length})`}>
        {!analysed.length ? <p className="text-sm text-slate-500">Nothing analysed yet for this client.</p> : (
          <div className="divide-y divide-slate-100">
            {analysed.map((a) => (
              <button key={a.name} onClick={() => setOpen(a)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-slate-50">
                {a.thumb ? <img src={a.thumb} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <div className="h-12 w-12 rounded-lg bg-slate-100" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.name}</p>
                  <p className="truncate text-xs text-slate-500">{a.format} · {a.hook}</p>
                </div>
                <div className="hidden max-w-[40%] flex-wrap justify-end gap-1 md:flex">{a.tags.slice(0, 4).map((t) => <span key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{t}</span>)}</div>
                <VerdictTag v={a.verdict} />
              </button>
            ))}
          </div>
        )}
      </Card>

      <AnalysisModal a={open} cur={cur} onClose={() => setOpen(null)} onDelete={remove} />
      <ScoreModal open={scoring} onClose={() => setScoring(false)} client={client} folder={cl?.drive_folder_id ? { id: cl.drive_folder_id, name: cl.drive_folder_name } : null} />
    </div>
  );
}

function Patterns({ title, icon, items }: { title: string; icon: React.ReactNode; items: { pattern: string; evidence: string }[] }) {
  if (!items?.length) return null;
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{icon}{title}</p>
      <ul className="space-y-1.5">{items.map((x, i) => <li key={i}><span className="font-medium text-slate-800">{x.pattern}</span> <span className="text-slate-500">· {x.evidence}</span></li>)}</ul>
    </div>
  );
}

function AnalysisModal({ a, cur, onClose, onDelete }: { a: Stored | null; cur: string; onClose: () => void; onDelete: (name: string) => void }) {
  if (!a) return null;
  const shown = ["spend", "roas", "cpa", "ctrLink", "cpm", "convRate", "hookRate", "holdRate"].filter((k) => a.metrics[k] !== undefined);
  return (
    <Modal open onClose={onClose} wide="xl" title={<span className="flex items-center gap-2"><VerdictTag v={a.verdict} /> {a.name}</span>}
      footer={<><Button variant="danger" onClick={() => { if (confirm("Remove this saved analysis?")) onDelete(a.name); }}><Trash2 className="h-4 w-4" /> Remove analysis</Button><Button variant="primary" onClick={onClose}>Close</Button></>}>
      <div className="grid gap-5 md:grid-cols-[260px_1fr]">
        <div className="space-y-3">
          {a.thumb && <img src={a.thumb} alt="" className="w-full rounded-xl ring-1 ring-slate-200" />}
          <div className="grid grid-cols-2 gap-2 text-xs">{shown.map((k) => <div key={k} className="rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200/70"><p className="text-slate-500">{METRIC[k]?.label || k}</p><p className="font-semibold">{fmtMetric(k, a.metrics[k], cur)}</p></div>)}</div>
          <p className="text-xs text-slate-400">{a.period} · analysed {new Date(a.at).toLocaleDateString()}</p>
        </div>
        <div className="space-y-3 text-sm">
          <p className="text-slate-700">{a.summary}</p>
          <dl className="grid gap-2 sm:grid-cols-3">
            {[["Format", a.format], ["Hook", a.hook], ["Angle", a.angle]].map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200/70"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium text-slate-800">{v}</dd></div>)}
          </dl>
          <div className="flex flex-wrap gap-1">{a.tags.map((t) => <span key={t} className="rounded-md bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{t}</span>)}</div>
          <List title={a.verdict === "loser" ? "Why it loses" : a.verdict === "winner" ? "Why it wins" : "Why it's average"} icon={a.verdict === "loser" ? <XCircle className="h-4 w-4 text-red-500" /> : <CheckCircle2 className="h-4 w-4 text-emerald-600" />} items={a.why} />
          <div className="grid gap-3 sm:grid-cols-2">
            <List title="Keep" icon={<CheckCircle2 className="h-4 w-4 text-brand-600" />} items={a.keep} />
            <List title="Iterate" icon={<Lightbulb className="h-4 w-4 text-amber-500" />} items={a.iterate} />
          </div>
        </div>
      </div>
    </Modal>
  );
}

// Pick a creative from Drive (all its sizes) + optional copy, get a score from the client's memory.
function ScoreModal({ open, onClose, client, folder }: { open: boolean; onClose: () => void; client: string; folder: { id: string; name: string } | null }) {
  const toast = useToast();
  const [files, setFiles] = useState<DriveItem[]>([]);
  const [picking, setPicking] = useState(false);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [res, setRes] = useState<ScoreResult | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true); setRes(null);
    try {
      setRes(await api<ScoreResult>("/api/analysis/score", { method: "POST", body: { client, name: files[0]?.name, fileIds: files.map((f) => f.id), isVideo: files.some((f) => f.mimeType.startsWith("video")), bodies: [body], titles: [title] } }));
    } catch (e: any) { toast(e.message, "err"); } finally { setBusy(false); }
  };
  return (
    <>
      <Modal open={open && !picking} onClose={onClose} wide title="Pre-launch score" footer={<><Button onClick={onClose}>Close</Button><Button variant="primary" onClick={run} loading={busy} disabled={!files.length}><ScanSearch className="h-4 w-4" /> Score</Button></>}>
        <div className="space-y-4">
          <div>
            <Label hint="Up to 3 files: the sizes of one creative">Creative</Label>
            <div className="flex flex-wrap items-center gap-2">
              {files.map((f) => <img key={f.id} src={`/api/drive/thumb/${f.id}`} alt={f.name} className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />)}
              <Button onClick={() => setPicking(true)}><FolderOpen className="h-4 w-4" /> {files.length ? "Change" : "Pick from Drive"}</Button>
            </div>
          </div>
          <div><Label htmlFor="analysis-primary-text-optional">Primary text (optional)</Label><Textarea id="analysis-primary-text-optional" value={body} onChange={(e) => setBody(e.target.value)} /></div>
          <div><Label htmlFor="analysis-headline-optional">Headline (optional)</Label><Input id="analysis-headline-optional" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          {busy && <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner className="h-4 w-4" /> Comparing with this client&apos;s winners and losers…</div>}
          {res && <ScoreView s={res} />}
        </div>
      </Modal>
      <DrivePicker open={picking} onClose={() => setPicking(false)} startFolder={folder} onPick={(f) => { setFiles(f.slice(0, 3)); setRes(null); setPicking(false); }} />
    </>
  );
}
