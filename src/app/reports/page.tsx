"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowDownRight, ArrowUp, ArrowUpRight, BarChart3, Columns3, Image as ImageIcon, LayoutGrid, Settings2, Video } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, ErrorBox, Input, Modal, PageHeader, Segmented, Select, Spinner, useApi, useStored } from "@/components/ui";
import { TrendChart } from "@/components/trend-chart";
import { DEFAULT_COLUMNS, DEFAULT_TILES, fmtMetric, METRIC, METRIC_GROUPS, METRICS } from "@/lib/metrics";

const PRESETS = [["today", "Today"], ["yesterday", "Yesterday"], ["last_3d", "Last 3 days"], ["last_7d", "Last 7 days"], ["last_14d", "Last 14 days"], ["last_30d", "Last 30 days"], ["this_month", "This month"], ["last_month", "Last month"], ["maximum", "Last 90 days"]];

type Row = Record<string, any> & { id: string; name: string; ids?: string[]; ads?: number };

const REPORTS: { id: string; label: string; sort: string; dir?: 1 | -1; kind?: string; minSpend?: number; cards: string[] }[] = [
  { id: "spend", label: "Highest spend", sort: "spend", cards: ["spend", "roas", "results", "revenue", "hookRate", "holdRate", "aov", "cpa"] },
  { id: "roas", label: "Top ads", sort: "roas", minSpend: 20, cards: ["roas", "spend", "cpa", "revenue", "ctrLink", "cpm"] },
  { id: "video", label: "Top videos", sort: "roas", kind: "video", minSpend: 10, cards: ["roas", "spend", "hookRate", "holdRate", "p50", "cpa"] },
  { id: "hook", label: "Best hooks", sort: "hookRate", kind: "video", minSpend: 10, cards: ["hookRate", "holdRate", "ctrLink", "spend", "roas"] },
  { id: "image", label: "Top images", sort: "roas", kind: "image", minSpend: 10, cards: ["roas", "spend", "cpa", "ctrLink", "cpm"] },
];
const TOP_N = 8;

export default function Reports() {
  const clients = useApi<{ data: any[] }>("/api/clients");
  const [client, setClient] = useStored("report.client", "");
  const [preset, setPreset] = useStored("report.preset", "last_7d");
  const [group, setGroup] = useStored("report.group", "creative");
  const [view, setView] = useStored<"grid" | "bars">("report.view2", "grid");
  const [cols, setCols] = useStored<string[]>("report.columns", DEFAULT_COLUMNS);
  const [cardCols, setCardCols] = useStored<string[]>("report.cards", REPORTS[0].cards);
  const [tiles, setTiles] = useStored<string[]>("report.tiles", DEFAULT_TILES);
  const [reportId, setReportId] = useStored("report.id", "spend");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "spend", dir: -1 });
  const [q, setQ] = useState("");
  const [minSpend, setMinSpend] = useState(0);
  const [kind, setKind] = useState("");
  const [pick, setPick] = useState<"cols" | "tiles" | null>(null);
  const [open, setOpen] = useState<Row | null>(null);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  useEffect(() => {
    const list = clients.data?.data || [];
    if (list.length && !list.some((c) => c.id === client)) setClient(list[0].id);
  }, [clients.data, client]); // eslint-disable-line react-hooks/exhaustive-deps
  const applyReport = (id: string) => {
    const r = REPORTS.find((x) => x.id === id) || REPORTS[0];
    setReportId(r.id); setSort({ key: r.sort, dir: r.dir || -1 }); setKind(r.kind || ""); setMinSpend(r.minSpend || 0); setCardCols(r.cards); setSelected(null);
  };
  useEffect(() => { const r = REPORTS.find((x) => x.id === reportId); if (r) { setSort({ key: r.sort, dir: r.dir || -1 }); setKind(r.kind || ""); setMinSpend(r.minSpend || 0); } }, [reportId]);

  const valid = (keys: string[]) => keys.filter((k) => METRIC[k]);
  const columns = valid(cols), tileKeys = valid(tiles), cardKeys = valid(cardCols);
  const report = useApi<{ data: Row[]; currency: string; resultAction: string }>(client ? `/api/reports?client=${client}&preset=${preset}&group=${group}` : null, [client, preset, group]);
  const overview = useApi<any>(client ? `/api/reports/overview?client=${client}&preset=${preset}` : null, [client, preset]);
  const cur = report.data?.currency || overview.data?.currency || "";
  const keyOf = (r: Row) => (group === "creative" ? r.name : r.id);
  const rows = useMemo(() => (report.data?.data || [])
    .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()) && r.spend >= minSpend && (!kind || r.kind === kind || (kind === "video" && r.kind === "mixed")))
    .sort((a, b) => ((a[sort.key] ?? 0) - (b[sort.key] ?? 0)) * sort.dir), [report.data, q, sort, minSpend, kind]);
  // Until you pick, the top 8 of the current sort are shown as cards.
  useEffect(() => { setSelected(null); }, [client, preset, group]);
  const shownKeys = selected ?? new Set(rows.slice(0, TOP_N).map(keyOf));
  const shown = rows.filter((r) => shownKeys.has(keyOf(r)));
  const toggle = (r: Row) => { const s = new Set(shownKeys); s.has(keyOf(r)) ? s.delete(keyOf(r)) : s.add(keyOf(r)); setSelected(s); };

  // Shade "better" values greener, relative to the other rows in this view (one hue, light → dark).
  const ranges = useMemo(() => {
    const out: Record<string, [number, number]> = {};
    for (const m of METRICS) {
      if (!m.good) continue;
      const v = rows.filter((r) => r.spend > 0 && r[m.key] > 0).map((r) => r[m.key]);
      if (v.length > 1) out[m.key] = [Math.min(...v), Math.max(...v)];
    }
    return out;
  }, [rows]);
  const heat = (key: string, v: number) => {
    const m = METRIC[key], r = ranges[key];
    if (!m?.good || !r || !v || r[0] === r[1]) return undefined;
    let t = (v - r[0]) / (r[1] - r[0]);
    if (m.good === "low") t = 1 - t;
    return t < 0.5 ? undefined : `rgb(16 185 129 / ${(0.1 + (t - 0.5) * 0.5).toFixed(2)})`;
  };
  const sortBy = (k: string) => setSort({ key: k, dir: sort.key === k ? (sort.dir === 1 ? -1 : 1) : -1 });

  if (clients.error) return <ErrorBox>{clients.error}</ErrorBox>;
  if (clients.loading && !clients.data) return <Spinner />;
  if (!clients.data?.data.length) return (
    <>
      <PageHeader title="Creative reports" />
      <Card><Empty title="Add a client first" icon={<BarChart3 size={32} />}>
        <p>Connect a client’s ad account to see performance metrics and creative comparisons.</p>
        <Link className="btn btn-primary mt-4" href="/clients">Set up clients</Link>
      </Empty></Card>
    </>
  );

  return (
    <div>
      <PageHeader title="Creative reports" subtitle="Compare ad spend, results and engagement by creative" actions={<>
        <Select aria-label="Client" value={client} onChange={(e) => setClient(e.target.value)} className="sm:w-52">{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select aria-label="Reporting period" value={preset} onChange={(e) => setPreset(e.target.value)} className="sm:w-40">{PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
      </>} />

      {/* Client dashboard */}
      <Card className="mb-6" title={<span>Key metrics <span className="flex flex-wrap items-center gap-3 sm:ml-3 sm:inline-flex text-xs font-normal text-slate-500"><Legend dashed={false} label="Selected period" /><Legend dashed label="Previous period" /></span></span>}
        actions={<Button size="sm" onClick={() => setPick("tiles")}><Settings2 className="h-3.5 w-3.5" /> Metric settings</Button>}>
        <ErrorBox>{overview.error}</ErrorBox>
        {overview.loading && !overview.data ? <Spinner /> : overview.data && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8">
            {tileKeys.map((k) => <Tile key={k} k={k} data={overview.data} cur={cur} />)}
          </div>
        )}
      </Card>

      {/* Report type */}
      <Select aria-label="Report type" className="mb-3 sm:hidden" value={reportId} onChange={e => applyReport(e.target.value)}>
        {REPORTS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
      </Select>
      <div className="mb-4 hidden flex-wrap gap-x-5 border-b border-slate-200 sm:flex">
        {REPORTS.map((r) => (
          <button key={r.id} aria-pressed={reportId === r.id} onClick={() => applyReport(r.id)} className={cx("min-h-11 border-b-2 text-sm font-medium", reportId === r.id ? "border-brand-600 text-ink" : "border-transparent text-slate-500 hover:text-ink")}>{r.label}</button>
        ))}
      </div>

      {/* Filters + card metrics */}
      <div className="mb-6 space-y-3">
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Select aria-label="Group ads" value={group} onChange={(e) => setGroup(e.target.value)} className="h-9 sm:w-48 py-0! text-sm"><option value="creative">Group by ad name</option><option value="ad">Every ad</option></Select>
          <Input aria-label="Filter by name" placeholder="Filter by name" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 sm:w-48 py-0! text-sm" />
          <Select aria-label="Creative type" value={kind} onChange={(e) => setKind(e.target.value)} className="h-9 sm:w-36 py-0! text-sm"><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option></Select>
          <Input aria-label="Minimum spend" type="number" placeholder="Min spend" value={minSpend || ""} onChange={(e) => setMinSpend(Number(e.target.value))} className="h-9 sm:w-32 py-0! text-sm" />
          <div className="ml-auto"><Segmented value={view} onChange={setView} options={[{ value: "grid", label: <span className="inline-flex items-center gap-1"><LayoutGrid className="h-4 w-4" /> Cards</span> }, { value: "bars", label: <span className="inline-flex items-center gap-1"><BarChart3 className="h-4 w-4" /> Compare</span> }]} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {cardKeys.map((k) => (
            <span key={k} className="inline-flex items-center gap-1 rounded-md bg-slate-100 pl-2.5 pr-1 text-[0.8125rem] font-medium text-slate-700">
              {METRIC[k].label}
              <button onClick={() => setCardCols(cardKeys.filter((x) => x !== k))} className="grid size-7 place-items-center max-md:w-9 pointer-coarse:w-9 rounded-md text-base text-slate-500 hover:bg-slate-200 hover:text-ink" aria-label={`Remove ${METRIC[k].label}`}>×</button>
            </span>
          ))}
          <Select aria-label="Add metric" value="" onChange={(e) => e.target.value && setCardCols([...cardKeys, e.target.value])} className="h-8 sm:w-40 py-0! text-sm">
            <option value="">+ Add metric</option>
            {METRIC_GROUPS.map((g) => <optgroup key={g} label={g}>{METRICS.filter((m) => m.group === g && !cardKeys.includes(m.key)).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</optgroup>)}
          </Select>
        </div>
      </div>

      <ErrorBox>{report.error}</ErrorBox>
      {report.loading && !report.data ? <div className="p-6"><Spinner /></div> : !rows.length ? <Card><Empty icon={<BarChart3 className="h-8 w-8" />} title="No data for this period" /></Card> : (
        <>
          {/* Selected creatives */}
          {!shown.length ? (
            <p className="mb-6 rounded-xl bg-surface p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">Tick creatives in the table below to show them here.</p>
          ) : view === "grid" ? (
            <div className="creative-grid mb-6">
              {shown.map((r) => <CreativeCard key={keyOf(r)} r={r} keys={cardKeys} cur={cur} heat={heat} onOpen={() => setOpen(r)} />)}
            </div>
          ) : (
            <div className="mb-6 grid gap-4 md:grid-cols-2">
              {cardKeys.map((k) => <CompareBars key={k} k={k} rows={shown} cur={cur} onOpen={setOpen} />)}
            </div>
          )}

          {/* Table: tick what to show above */}
          <Card pad={false} title={<span>{rows.length} {group === "creative" ? "creatives" : "ads"} <span className="ml-2 text-sm font-normal text-slate-500">{shown.length} shown above</span></span>} actions={<>
            <Button size="sm" onClick={() => setSelected(new Set(rows.slice(0, TOP_N).map(keyOf)))}>Top {TOP_N}</Button>
            <Button size="sm" onClick={() => setSelected(new Set())}>Clear</Button>
            <Button size="sm" onClick={() => setPick("cols")}><Columns3 className="h-3.5 w-3.5" /> Columns</Button>
          </>}>
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full text-sm" style={{ minWidth: 380 + columns.length * 120 }}>
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-left text-[0.8125rem] font-medium text-slate-600">
                    <th className="sm:sticky left-0 z-10 bg-slate-50 p-3 pl-5">Ad name</th>
                    {columns.map((k) => (
                      <th key={k} aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : undefined} title={METRIC[k].help} className="whitespace-nowrap text-right hover:text-slate-900">
                        <button className="inline-flex min-h-11 items-center gap-1 px-3" onClick={() => sortBy(k)}>{METRIC[k].label}{sort.key === k && (sort.dir === -1 ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}</button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const on = shownKeys.has(keyOf(r));
                    return (
                      <tr key={keyOf(r)} className={cx("group border-b border-slate-100 transition hover:bg-slate-50/70", on && "bg-brand-50/30")}>
                        <td className="sm:sticky left-0 z-10 bg-surface p-3 pl-4 group-hover:bg-slate-50">
                          <div className="flex items-center gap-3">
                            <input type="checkbox" checked={on} onChange={() => toggle(r)} className="h-4 w-4 accent-brand-600" aria-label={`Show ${r.name}`} />
                            <button onClick={() => setOpen(r)} className="flex min-w-0 items-center gap-3 text-left">
                              <Thumb r={r} className="h-11 w-11 shrink-0" />
                              <span className="min-w-0"><span className="block max-w-[280px] truncate font-medium hover:underline" title={r.name}>{r.name}</span><span className="text-xs text-slate-500">{r.ads ? `${r.ads} ad${r.ads > 1 ? "s" : ""}` : r.adset}</span></span>
                            </button>
                          </div>
                        </td>
                        {columns.map((k) => <td key={k} className="p-1.5 text-right tabular-nums"><span className="block rounded-md px-2 py-2" style={{ background: heat(k, r[k]) }}>{fmtMetric(k, r[k], cur)}</span></td>)}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="mt-3 text-xs text-slate-500">Greener = better than the other {group === "creative" ? "creatives" : "ads"} in this view. Hook rate = 3-second video views ÷ impressions. Hold rate = ThruPlays ÷ impressions. Click a creative for its details.</p>
        </>
      )}

      <MetricPicker open={pick === "cols"} title="Table columns" value={columns} onClose={() => setPick(null)} onChange={setCols} reset={DEFAULT_COLUMNS} />
      <MetricPicker open={pick === "tiles"} title="Key metrics" value={tileKeys} onClose={() => setPick(null)} onChange={setTiles} reset={DEFAULT_TILES} />
      <Detail row={open} onClose={() => setOpen(null)} client={client} preset={preset} cur={cur} average={overview.data?.totals} />
    </div>
  );
}

// One creative as a card: sharp image or a video that plays on hover, then its numbers.
function CreativeCard({ r, keys, cur, heat, onOpen }: { r: Row; keys: string[]; cur: string; heat: (k: string, v: number) => string | undefined; onOpen: () => void }) {
  return (
    <div className="panel overflow-hidden transition-colors hover:border-slate-400">
      <button aria-label={`View ${r.name}`} onClick={onOpen} className="relative block aspect-[4/5] w-full bg-slate-100 focus-visible:-outline-offset-2">
        <Media r={r} hoverPlay className="h-full w-full" />
        {r.kind && <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-solid/80 px-2 py-0.5 text-xs font-medium text-white">{r.kind === "image" ? <ImageIcon className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}{r.kind === "video" ? "Video" : r.kind === "mixed" ? "Mixed" : "Image"}</span>}
      </button>
      <button onClick={onOpen} className="block w-full p-4 text-left focus-visible:-outline-offset-2">
        <p className="line-clamp-2 text-[0.9375rem] font-semibold tracking-tight" title={r.name}>{r.name}</p>
        <dl className="mt-3 space-y-1.5">
          {keys.map((k) => (
            <div key={k} className="flex items-center justify-between gap-2 text-[0.8125rem]">
              <dt className="text-slate-500">{METRIC[k].label}</dt>
              <dd className="rounded-md px-1.5 py-0.5 font-medium tabular-nums" style={{ background: heat(k, r[k]) }}>{fmtMetric(k, r[k], cur)}</dd>
            </div>
          ))}
        </dl>
      </button>
    </div>
  );
}

// One metric compared across the shown creatives (one chart per metric, one hue).
function CompareBars({ k, rows, cur, onOpen }: { k: string; rows: Row[]; cur: string; onOpen: (r: Row) => void }) {
  const m = METRIC[k];
  const list = [...rows].sort((a, b) => (m.good === "low" ? (a[k] || Infinity) - (b[k] || Infinity) : (b[k] || 0) - (a[k] || 0)));
  const max = Math.max(...list.map((r) => r[k] || 0), 0) || 1;
  return (
    <Card title={<span>{m.label}{m.good && <span className="ml-2 text-xs font-normal text-slate-400">{m.good === "low" ? "lower is better" : "higher is better"}</span>}</span>}>
      <div className="space-y-2">
        {list.map((r) => (
          <button key={r.id + r.name} onClick={() => onOpen(r)} className="group flex w-full items-center gap-3 text-left">
            <Thumb r={r} className="h-8 w-8 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2 text-sm"><span className="truncate group-hover:underline">{r.name}</span><span className="shrink-0 font-medium tabular-nums">{fmtMetric(k, r[k], cur)}</span></div>
              <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.max(1, ((r[k] || 0) / max) * 100)}%` }} /></div>
            </div>
          </button>
        ))}
      </div>
    </Card>
  );
}

function Legend({ dashed, label }: { dashed: boolean; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><svg width="18" height="6"><line x1="0" x2="18" y1="3" y2="3" stroke={dashed ? "var(--color-slate-400)" : "var(--color-brand-600)"} strokeWidth="2" strokeDasharray={dashed ? "3 3" : undefined} /></svg>{label}</span>;
}

function Thumb({ r, className }: { r: Row; className?: string }) {
  const src = r.image || r.thumb;
  return src ? <img src={src} alt="" loading="lazy" className={cx("rounded-lg object-cover ring-1 ring-slate-200", className)} /> : <div className={cx("rounded-lg bg-slate-100", className)} />;
}

// Full-size image, or the video itself (plays muted on hover in cards, with controls in the detail view).
function Media({ r, className, hoverPlay, controls }: { r: Row; className?: string; hoverPlay?: boolean; controls?: boolean }) {
  const poster = r.thumb || r.image;
  if (r.video) {
    return (
      <video src={r.video} poster={poster} muted={!controls} loop={!controls} playsInline preload={controls ? "metadata" : "none"} controls={controls}
        className={cx("object-contain", controls && "bg-black", className)}
        onMouseEnter={hoverPlay ? (e) => { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) e.currentTarget.play().catch(() => {}); } : undefined}
        onMouseLeave={hoverPlay ? (e) => { e.currentTarget.pause(); } : undefined} />
    );
  }
  return (r.image || poster) ? <img src={r.image || poster} alt="" loading="lazy" className={cx("object-contain", className)} /> : <div className={cx("bg-slate-100", className)} />;
}

// Change vs the previous period. Colored by whether it is better, with an arrow and sign (never color alone).
function Change({ k, now, before }: { k: string; now: number; before: number }) {
  if (!before || !Number.isFinite(now)) return null;
  const pct = ((now - before) / Math.abs(before)) * 100;
  if (!Number.isFinite(pct)) return null;
  const m = METRIC[k];
  const better = m.good ? (m.good === "high" ? pct > 0 : pct < 0) : null;
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums",
      better === null ? "bg-slate-50 text-slate-600" : better ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
      <Icon className="h-3 w-3" />{pct > 0 ? "+" : ""}{pct.toFixed(1)}%
    </span>
  );
}

function Tile({ k, data, cur }: { k: string; data: any; cur: string }) {
  const m = METRIC[k];
  return (
    <div className="flex flex-col py-1">
      <p className="text-sm font-medium text-slate-500" title={m.help}>{m.label}</p>
      <div className="mt-1 flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2"><p className="text-lg font-[580] tabular-nums tracking-[-0.035em] sm:text-[1.375rem]">{fmtMetric(k, data.totals[k], cur)}</p><Change k={k} now={data.totals[k]} before={data.prevTotals[k]} /></div>
      <div className="mt-auto pt-2"><TrendChart values={data.days.map((d: any) => d[k])} prev={data.prevDays.map((d: any) => d[k])} dates={data.days.map((d: any) => d.date)} format={(v) => fmtMetric(k, v, cur)} height={44} label={`${m.label} per day`} /></div>
    </div>
  );
}

function MetricPicker({ open, title, value, onChange, onClose, reset }: { open: boolean; title: string; value: string[]; onChange: (v: string[]) => void; onClose: () => void; reset: string[] }) {
  const toggle = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  const move = (k: string, d: -1 | 1) => { const i = value.indexOf(k), j = i + d; if (j < 0 || j >= value.length) return; const v = [...value]; [v[i], v[j]] = [v[j], v[i]]; onChange(v); };
  return (
    <Modal open={open} onClose={onClose} wide title={title} footer={<><Button className="mr-auto" onClick={() => onChange(reset)}>Reset to default</Button><Button variant="primary" onClick={onClose}>Done</Button></>}>
      <div className="grid gap-6 md:grid-cols-[1fr_240px]">
        <div className="grid gap-5 sm:grid-cols-2">
          {METRIC_GROUPS.map((g) => (
            <div key={g}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">{g}</p>
              {METRICS.filter((m) => m.group === g).map((m) => (
                <label key={m.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-sm hover:bg-slate-50" title={m.help}>
                  <input type="checkbox" checked={value.includes(m.key)} onChange={() => toggle(m.key)} className="accent-brand-600" />{m.label}
                </label>
              ))}
            </div>
          ))}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Order</p>
          <ol className="space-y-1">
            {value.map((k) => (
              <li key={k} className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 text-sm ring-1 ring-slate-200/70">
                {METRIC[k].label}
                <span className="flex gap-0.5 text-slate-400">
                  <button onClick={() => move(k, -1)} className="rounded p-0.5 hover:bg-surface hover:text-slate-800" aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(k, 1)} className="rounded p-0.5 hover:bg-surface hover:text-slate-800" aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Modal>
  );
}

// Everything about one creative: preview, all numbers vs the account, and a trend per day.
function Detail({ row, onClose, client, preset, cur, average }: { row: Row | null; onClose: () => void; client: string; preset: string; cur: string; average?: Record<string, number> }) {
  const [metric, setMetric] = useState("spend");
  const [preview, setPreview] = useState<string | null>(null);
  const [pvLoading, setPvLoading] = useState(false);
  const [format, setFormat] = useState("MOBILE_FEED_STANDARD");
  useEffect(() => { setPreview(null); }, [row, format]);
  const ids = row?.ids?.length ? row.ids : row ? [row.id] : [];
  const trend = useApi<{ days: any[] }>(row ? `/api/reports/trend?client=${client}&preset=${preset}&ids=${ids.join(",")}` : null, [row?.id, preset]);
  if (!row) return null;
  const loadPreview = async () => {
    setPvLoading(true);
    try { const r = await api<{ html?: string }>(`/api/meta/preview?ad=${row.id}&format=${format}`); setPreview(r.html || "<p>No preview available</p>"); }
    catch (e: any) { setPreview(`<p style="font-family:sans-serif;color:#b91c1c">${e.message}</p>`); }
    finally { setPvLoading(false); }
  };
  const days = trend.data?.days || [];
  return (
    <Modal open onClose={onClose} wide="xl" title={<span className="flex items-center gap-2">{row.name}{row.kind && <Badge tone="PAUSED">{row.kind}</Badge>}</span>}>
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          {preview ? (
            <iframe srcDoc={preview.replace(/<iframe /, '<iframe style="border:0;max-width:100%" ')} className="h-[560px] w-full rounded-xl ring-1 ring-slate-200" title="Meta preview" />
          ) : (
            <Media r={row} controls className="aspect-square w-full rounded-xl" />
          )}
          <div className="flex flex-wrap gap-2">
            <Select aria-label="Preview format" value={format} onChange={(e) => setFormat(e.target.value)} className="h-9 py-0! text-xs">
              <option value="MOBILE_FEED_STANDARD">Facebook feed</option>
              <option value="INSTAGRAM_STANDARD">Instagram feed</option>
              <option value="INSTAGRAM_STORY">Instagram story</option>
              <option value="INSTAGRAM_REELS">Instagram reels</option>
              <option value="FACEBOOK_STORY_MOBILE">Facebook story</option>
            </Select>
            <Button size="sm" loading={pvLoading} onClick={loadPreview}>Show Meta preview</Button>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200/70">
            <p><span className="text-slate-400">Campaign:</span> {row.campaign || "Not set"}</p>
            <p className="mt-1"><span className="text-slate-400">Ad sets:</span> {row.adset || "Not set"}</p>
            {row.ads ? <p className="mt-1"><span className="text-slate-400">Ads with this name:</span> {row.ads}</p> : null}
            {row.created && <p className="mt-1"><span className="text-slate-400">Launched:</span> {new Date(row.created).toLocaleDateString()}</p>}
          </div>
        </div>
        <div className="min-w-0 space-y-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold">{METRIC[metric].label} per day</p>
              <Select aria-label="Trend metric" value={metric} onChange={(e) => setMetric(e.target.value)} className="h-8 py-0! w-48! text-xs">{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select>
            </div>
            <ErrorBox>{trend.error}</ErrorBox>
            {trend.loading && !days.length ? <Spinner /> : days.length ? (
              <div className="pt-8"><TrendChart values={days.map((d) => d[metric])} dates={days.map((d) => d.date)} format={(v) => fmtMetric(metric, v, cur)} height={170} axes label={`${METRIC[metric].label} per day`} /></div>
            ) : null}
          </div>
          {METRIC_GROUPS.map((g) => (
            <div key={g}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">{g}</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {METRICS.filter((m) => m.group === g).map((m) => (
                  <button key={m.key} onClick={() => setMetric(m.key)} title={m.help} className={cx("rounded-xl p-2.5 text-left ring-1 transition", metric === m.key ? "bg-brand-50 ring-brand-200" : "bg-surface ring-slate-200/80 hover:bg-slate-50")}>
                    <p className="text-xs text-slate-500">{m.label}</p>
                    <div className="flex items-center gap-1.5"><span className="font-semibold tabular-nums">{fmtMetric(m.key, row[m.key], cur)}</span>{average && m.good && m.fmt !== "num" && m.key !== "revenue" && <Change k={m.key} now={row[m.key]} before={average[m.key]} />}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {average && <p className="text-xs text-slate-500">The % next to a number compares this creative with the whole account in the same period.</p>}
        </div>
      </div>
    </Modal>
  );
}
