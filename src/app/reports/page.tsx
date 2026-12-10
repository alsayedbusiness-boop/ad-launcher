"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowDownRight, ArrowUp, ArrowUpRight, BarChart3, Columns3, Image as ImageIcon, LayoutGrid, Rows3, Settings2, Video } from "lucide-react";
import { api, Badge, Button, Card, cx, Empty, ErrorBox, Input, Modal, PageHeader, Segmented, Select, Spinner, useApi } from "@/components/ui";
import { TrendChart } from "@/components/trend-chart";
import { DEFAULT_COLUMNS, DEFAULT_TILES, fmtMetric, METRIC, METRIC_GROUPS, METRICS } from "@/lib/metrics";

const PRESETS = [["today", "Today"], ["yesterday", "Yesterday"], ["last_3d", "Last 3 days"], ["last_7d", "Last 7 days"], ["last_14d", "Last 14 days"], ["last_30d", "Last 30 days"], ["this_month", "This month"], ["last_month", "Last month"], ["maximum", "Last 90 days"]];

// Remember choices in this browser.
function useStored<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => { try { const s = localStorage.getItem(key); if (s) setV(JSON.parse(s)); } catch {} }, [key]);
  const set = (x: T) => { setV(x); try { localStorage.setItem(key, JSON.stringify(x)); } catch {} };
  return [v, set] as const;
}

type Row = Record<string, any> & { id: string; name: string; ids?: string[]; ads?: number };

export default function Reports() {
  const clients = useApi<{ data: any[] }>("/api/clients");
  const [client, setClient] = useStored("report.client", "");
  const [preset, setPreset] = useStored("report.preset", "last_7d");
  const [group, setGroup] = useStored("report.group", "creative");
  const [view, setView] = useStored<"table" | "cards">("report.view", "cards");
  const [cols, setCols] = useStored<string[]>("report.columns", DEFAULT_COLUMNS);
  const [tiles, setTiles] = useStored<string[]>("report.tiles", DEFAULT_TILES);
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "spend", dir: -1 });
  const [q, setQ] = useState("");
  const [minSpend, setMinSpend] = useState(0);
  const [kind, setKind] = useState("");
  const [pick, setPick] = useState<"cols" | "tiles" | null>(null);
  const [open, setOpen] = useState<Row | null>(null);
  useEffect(() => {
    const list = clients.data?.data || [];
    if (list.length && !list.some((c) => c.id === client)) setClient(list[0].id);
  }, [clients.data, client]); // eslint-disable-line react-hooks/exhaustive-deps

  const valid = (keys: string[]) => keys.filter((k) => METRIC[k]);
  const columns = valid(cols), tileKeys = valid(tiles);
  const report = useApi<{ data: Row[]; currency: string; resultAction: string }>(client ? `/api/reports?client=${client}&preset=${preset}&group=${group}` : null, [client, preset, group]);
  const overview = useApi<any>(client ? `/api/reports/overview?client=${client}&preset=${preset}` : null, [client, preset]);
  const cur = report.data?.currency || overview.data?.currency || "";
  const rows = useMemo(() => (report.data?.data || [])
    .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()) && r.spend >= minSpend && (!kind || r.kind === kind))
    .sort((a, b) => ((a[sort.key] ?? 0) - (b[sort.key] ?? 0)) * sort.dir), [report.data, q, sort, minSpend, kind]);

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
    return t < 0.5 ? undefined : `rgb(16 185 129 / ${(0.08 + (t - 0.5) * 0.5).toFixed(2)})`;
  };

  return (
    <div>
      <PageHeader title="Creative reports" subtitle="Per client: overview, every creative with its own numbers, and a detail view per ad" actions={<>
        <Select value={client} onChange={(e) => setClient(e.target.value)} className="w-52!">{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select value={preset} onChange={(e) => setPreset(e.target.value)} className="w-40!">{PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
      </>} />

      {/* Client dashboard */}
      <Card className="mb-6" title={<span>Key metrics <span className="ml-3 inline-flex items-center gap-3 text-xs font-normal text-slate-500"><Legend dashed={false} label="Selected period" /><Legend dashed label="Previous period" /></span></span>}
        actions={<Button size="sm" onClick={() => setPick("tiles")}><Settings2 className="h-3.5 w-3.5" /> Metric settings</Button>}>
        <ErrorBox>{overview.error}</ErrorBox>
        {overview.loading && !overview.data ? <Spinner /> : overview.data && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {tileKeys.map((k) => <Tile key={k} k={k} data={overview.data} cur={cur} />)}
          </div>
        )}
      </Card>

      {/* Creatives */}
      <Card pad={false} title={<span>{rows.length} {group === "creative" ? "creatives" : "ads"} <span className="ml-2 text-xs font-normal text-slate-400">purchases = {report.data?.resultAction}</span></span>} actions={<>
        <Input placeholder="Filter by name" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 py-0! w-44! text-xs" />
        <Input type="number" placeholder="Min spend" value={minSpend || ""} onChange={(e) => setMinSpend(Number(e.target.value))} className="h-8 py-0! w-24! text-xs" />
        <Select value={kind} onChange={(e) => setKind(e.target.value)} className="h-8 py-0! w-28! text-xs"><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option></Select>
        <Select value={group} onChange={(e) => setGroup(e.target.value)} className="h-8 py-0! w-36! text-xs"><option value="creative">Group by ad name</option><option value="ad">Every ad</option></Select>
        <Button size="sm" onClick={() => setPick("cols")}><Columns3 className="h-3.5 w-3.5" /> Columns</Button>
        <Segmented value={view} onChange={setView} options={[{ value: "cards", label: <LayoutGrid className="h-3.5 w-3.5" /> }, { value: "table", label: <Rows3 className="h-3.5 w-3.5" /> }]} />
      </>}>
        <ErrorBox>{report.error}</ErrorBox>
        {report.loading && !report.data ? <div className="p-6"><Spinner /></div> : !rows.length ? <Empty icon={<BarChart3 className="h-8 py-0! w-8" />} title="No data for this period" /> : view === "table" ? (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: 320 + columns.length * 120 }}>
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  <th className="sticky left-0 z-10 bg-slate-50 p-3 pl-5">Ad name</th>
                  {columns.map((k) => (
                    <th key={k} title={METRIC[k].help} className="cursor-pointer whitespace-nowrap p-3 text-right hover:text-slate-900" onClick={() => setSort({ key: k, dir: sort.key === k ? (sort.dir === 1 ? -1 : 1) : -1 })}>
                      <span className="inline-flex items-center gap-1">{METRIC[k].label}{sort.key === k && (sort.dir === -1 ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id + r.name} onClick={() => setOpen(r)} className="group cursor-pointer border-b border-slate-100 transition hover:bg-slate-50/70">
                    <td className="sticky left-0 z-10 bg-white p-3 pl-5 group-hover:bg-slate-50">
                      <div className="flex items-center gap-3">
                        <Thumb r={r} className="h-11 w-11" />
                        <div className="min-w-0"><p className="max-w-[300px] truncate font-medium" title={r.name}>{r.name}</p><p className="text-xs text-slate-500">{r.ads ? `${r.ads} ad${r.ads > 1 ? "s" : ""}` : r.adset}</p></div>
                      </div>
                    </td>
                    {columns.map((k) => <td key={k} className="p-1.5 text-right tabular-nums"><span className="block rounded-md px-2 py-2" style={{ background: heat(k, r[k]) }}>{fmtMetric(k, r[k], cur)}</span></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <div className="col-span-full -mt-1 flex items-center gap-2 text-xs text-slate-500">
              Sort by
              <Select value={sort.key} onChange={(e) => setSort({ key: e.target.value, dir: -1 })} className="h-8 py-0! w-44! text-xs">{columns.map((k) => <option key={k} value={k}>{METRIC[k].label}</option>)}</Select>
              <button className="rounded-md p-1 hover:bg-slate-100" onClick={() => setSort({ ...sort, dir: sort.dir === 1 ? -1 : 1 })} aria-label="Sort direction">{sort.dir === -1 ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />}</button>
            </div>
            {rows.map((r) => (
              <button key={r.id + r.name} onClick={() => setOpen(r)} className="overflow-hidden rounded-2xl bg-white text-left shadow-soft ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="relative aspect-square bg-slate-100">
                  <Thumb r={r} className="h-full w-full rounded-none ring-0" />
                  {r.kind && <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-ink/80 px-1.5 py-0.5 text-[11px] font-medium text-white">{r.kind === "video" ? <Video className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}{r.kind === "video" ? "Video" : r.kind === "mixed" ? "Mixed" : "Image"}</span>}
                </div>
                <div className="p-3.5">
                  <p className="truncate text-sm font-semibold" title={r.name}>{r.name}</p>
                  <p className="mb-2 text-[11px] text-slate-500">{r.ads ? `${r.ads} ad${r.ads > 1 ? "s" : ""} · ` : ""}<Badge tone={r.status === "ACTIVE" ? "ACTIVE" : "PAUSED"}>{r.status === "ACTIVE" ? "Active" : "Paused"}</Badge></p>
                  <dl className="space-y-1">
                    {columns.slice(0, 8).map((k) => (
                      <div key={k} className="flex items-center justify-between text-[12.5px]">
                        <dt className="text-slate-500">{METRIC[k].label}</dt>
                        <dd className="rounded-md px-1.5 py-0.5 font-medium tabular-nums" style={{ background: heat(k, r[k]) }}>{fmtMetric(k, r[k], cur)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Greener = better than the other {group === "creative" ? "creatives" : "ads"} in this view. Hook rate = 3-second video views ÷ impressions. Hold rate = ThruPlays ÷ impressions. Click a creative for its details.</p>

      <MetricPicker open={pick === "cols"} title="Columns" value={columns} onClose={() => setPick(null)} onChange={setCols} reset={DEFAULT_COLUMNS} />
      <MetricPicker open={pick === "tiles"} title="Key metrics" value={tileKeys} onClose={() => setPick(null)} onChange={setTiles} reset={DEFAULT_TILES} />
      <Detail row={open} onClose={() => setOpen(null)} client={client} preset={preset} cur={cur} average={overview.data?.totals} />
    </div>
  );
}

function Legend({ dashed, label }: { dashed: boolean; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><svg width="18" height="6"><line x1="0" x2="18" y1="3" y2="3" stroke={dashed ? "#94a3b8" : "#5b46f0"} strokeWidth="2" strokeDasharray={dashed ? "3 3" : undefined} /></svg>{label}</span>;
}

function Thumb({ r, className }: { r: Row; className?: string }) {
  const src = r.image || r.thumb;
  return src ? <img src={src} alt="" loading="lazy" className={cx("rounded-xl object-cover ring-1 ring-slate-200", className)} /> : <div className={cx("rounded-xl bg-gradient-to-br from-slate-100 to-slate-200", className)} />;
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
    <span className={cx("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ring-1",
      better === null ? "bg-slate-50 text-slate-600 ring-slate-200" : better ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200")}>
      <Icon className="h-3 w-3" />{pct > 0 ? "+" : ""}{pct.toFixed(1)}%
    </span>
  );
}

function Tile({ k, data, cur }: { k: string; data: any; cur: string }) {
  const m = METRIC[k];
  return (
    <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/80">
      <p className="text-xs font-medium text-slate-500" title={m.help}>{m.label}</p>
      <div className="mt-1 flex items-center gap-2"><p className="text-xl font-semibold tabular-nums tracking-tight">{fmtMetric(k, data.totals[k], cur)}</p><Change k={k} now={data.totals[k]} before={data.prevTotals[k]} /></div>
      <div className="mt-2"><TrendChart values={data.days.map((d: any) => d[k])} prev={data.prevDays.map((d: any) => d[k])} dates={data.days.map((d: any) => d.date)} format={(v) => fmtMetric(k, v, cur)} height={44} label={`${m.label} per day`} /></div>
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
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g}</p>
              {METRICS.filter((m) => m.group === g).map((m) => (
                <label key={m.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-sm hover:bg-slate-50" title={m.help}>
                  <input type="checkbox" checked={value.includes(m.key)} onChange={() => toggle(m.key)} className="accent-brand-600" />{m.label}
                </label>
              ))}
            </div>
          ))}
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Order</p>
          <ol className="space-y-1">
            {value.map((k) => (
              <li key={k} className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 text-sm ring-1 ring-slate-200/70">
                {METRIC[k].label}
                <span className="flex gap-0.5 text-slate-400">
                  <button onClick={() => move(k, -1)} className="rounded p-0.5 hover:bg-white hover:text-slate-800" aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(k, 1)} className="rounded p-0.5 hover:bg-white hover:text-slate-800" aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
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
            <Thumb r={row} className="aspect-square w-full" />
          )}
          <div className="flex gap-2">
            <Select value={format} onChange={(e) => setFormat(e.target.value)} className="h-9 flex-1 py-0! text-xs">
              <option value="MOBILE_FEED_STANDARD">Facebook feed</option>
              <option value="INSTAGRAM_STANDARD">Instagram feed</option>
              <option value="INSTAGRAM_STORY">Instagram story</option>
              <option value="INSTAGRAM_REELS">Instagram reels</option>
              <option value="FACEBOOK_STORY_MOBILE">Facebook story</option>
            </Select>
            <Button size="sm" loading={pvLoading} onClick={loadPreview}>Show Meta preview</Button>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200/70">
            <p><span className="text-slate-400">Campaign:</span> {row.campaign || "—"}</p>
            <p className="mt-1"><span className="text-slate-400">Ad set(s):</span> {row.adset || "—"}</p>
            {row.ads ? <p className="mt-1"><span className="text-slate-400">Ads with this name:</span> {row.ads}</p> : null}
            {row.created && <p className="mt-1"><span className="text-slate-400">Launched:</span> {new Date(row.created).toLocaleDateString()}</p>}
          </div>
        </div>
        <div className="min-w-0 space-y-5">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{METRIC[metric].label} per day</p>
              <Select value={metric} onChange={(e) => setMetric(e.target.value)} className="h-8 py-0! w-48! text-xs">{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</Select>
            </div>
            <ErrorBox>{trend.error}</ErrorBox>
            {trend.loading && !days.length ? <Spinner /> : days.length ? (
              <div className="pt-8"><TrendChart values={days.map((d) => d[metric])} dates={days.map((d) => d.date)} format={(v) => fmtMetric(metric, v, cur)} height={170} axes label={`${METRIC[metric].label} per day`} /></div>
            ) : null}
          </div>
          {METRIC_GROUPS.map((g) => (
            <div key={g}>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{g}</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {METRICS.filter((m) => m.group === g).map((m) => (
                  <button key={m.key} onClick={() => setMetric(m.key)} title={m.help} className={cx("rounded-xl p-2.5 text-left ring-1 transition", metric === m.key ? "bg-brand-50 ring-brand-200" : "bg-white ring-slate-200/80 hover:bg-slate-50")}>
                    <p className="text-[11px] text-slate-500">{m.label}</p>
                    <div className="flex items-center gap-1.5"><span className="font-semibold tabular-nums">{fmtMetric(m.key, row[m.key], cur)}</span>{average && m.good && m.fmt !== "num" && m.key !== "revenue" && <Change k={m.key} now={row[m.key]} before={average[m.key]} />}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {average && <p className="text-[11px] text-slate-500">The % next to a number compares this creative with the whole account in the same period.</p>}
        </div>
      </div>
    </Modal>
  );
}
