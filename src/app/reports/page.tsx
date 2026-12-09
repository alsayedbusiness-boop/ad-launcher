"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, BarChart3 } from "lucide-react";
import { Badge, Card, cx, Empty, ErrorBox, fmtMoney, fmtNum, Input, PageHeader, Select, Spinner, Stat, useApi } from "@/components/ui";

const PRESETS = [["today", "Today"], ["yesterday", "Yesterday"], ["last_3d", "Last 3 days"], ["last_7d", "Last 7 days"], ["last_14d", "Last 14 days"], ["last_30d", "Last 30 days"], ["this_month", "This month"], ["last_month", "Last month"], ["maximum", "Lifetime"]];
const COLS: { key: string; label: string; fmt: (v: number, cur: string) => string; good?: "high" | "low" }[] = [
  { key: "spend", label: "Spend", fmt: (v, c) => fmtMoney(v, c) },
  { key: "impressions", label: "Impr.", fmt: (v) => fmtNum(v) },
  { key: "ctr", label: "CTR", fmt: (v) => `${fmtNum(v, 2)}%`, good: "high" },
  { key: "cpm", label: "CPM", fmt: (v, c) => fmtMoney(v, c), good: "low" },
  { key: "hookRate", label: "Hook rate", fmt: (v) => (v ? `${fmtNum(v, 1)}%` : "—"), good: "high" },
  { key: "holdRate", label: "Hold rate", fmt: (v) => (v ? `${fmtNum(v, 1)}%` : "—"), good: "high" },
  { key: "results", label: "Results", fmt: (v) => fmtNum(v), good: "high" },
  { key: "cpa", label: "Cost / result", fmt: (v, c) => (v ? fmtMoney(v, c) : "—"), good: "low" },
  { key: "roas", label: "ROAS", fmt: (v) => (v ? fmtNum(v, 2) : "—"), good: "high" },
];

export default function Reports() {
  const clients = useApi<{ data: any[] }>("/api/clients");
  const [client, setClient] = useState("");
  const [preset, setPreset] = useState("last_7d");
  const [group, setGroup] = useState("creative");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: "spend", dir: -1 });
  const [q, setQ] = useState("");
  const [minSpend, setMinSpend] = useState(0);
  useEffect(() => { if (!client && clients.data?.data[0]) setClient(clients.data.data[0].id); }, [clients.data, client]);
  const { data, loading, error } = useApi<{ data: any[]; currency: string; resultAction: string }>(client ? `/api/reports?client=${client}&preset=${preset}&group=${group}` : null, [client, preset, group]);
  const cur = data?.currency || "";
  const rows = useMemo(() => (data?.data || []).filter((r) => r.name.toLowerCase().includes(q.toLowerCase()) && r.spend >= minSpend).sort((a, b) => ((a[sort.key] ?? 0) - (b[sort.key] ?? 0)) * sort.dir), [data, q, sort, minSpend]);
  const tot = useMemo(() => {
    const s = (k: string) => rows.reduce((a, r) => a + r[k], 0);
    const spend = s("spend"), results = s("results"), revenue = s("revenue"), imp = s("impressions"), clicks = s("clicks");
    return { spend, results, cpa: results ? spend / results : 0, roas: spend ? revenue / spend : 0, ctr: imp ? (clicks / imp) * 100 : 0 };
  }, [rows]);
  // Benchmarks for color coding: median of rows with spend.
  const median = (k: string) => { const v = rows.filter((r) => r.spend > 0 && r[k] > 0).map((r) => r[k]).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : 0; };
  const med = Object.fromEntries(COLS.map((c) => [c.key, median(c.key)]));
  const tone = (c: (typeof COLS)[number], v: number) => {
    if (!c.good || !v || !med[c.key]) return "";
    const better = c.good === "high" ? v >= med[c.key] * 1.2 : v <= med[c.key] * 0.8;
    const worse = c.good === "high" ? v <= med[c.key] * 0.8 : v >= med[c.key] * 1.2;
    return better ? "bg-emerald-50 text-emerald-700" : worse ? "bg-red-50 text-red-700" : "";
  };
  return (
    <div>
      <PageHeader title="Creative reports" subtitle="Which creatives win, per client" actions={<>
        <Select value={client} onChange={(e) => setClient(e.target.value)} className="w-52">{clients.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        <Select value={preset} onChange={(e) => setPreset(e.target.value)} className="w-40">{PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Select value={group} onChange={(e) => setGroup(e.target.value)} className="w-44"><option value="creative">Group by creative</option><option value="ad">Every ad</option></Select>
      </>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
        <Stat label="Spend" value={fmtMoney(tot.spend, cur)} />
        <Stat label="Results" value={fmtNum(tot.results)} />
        <Stat label="Cost / result" value={tot.cpa ? fmtMoney(tot.cpa, cur) : "—"} />
        <Stat label="ROAS" value={tot.roas ? fmtNum(tot.roas, 2) : "—"} />
        <Stat label="CTR" value={`${fmtNum(tot.ctr, 2)}%`} />
      </div>
      <Card pad={false} title={<span>{rows.length} {group === "creative" ? "creatives" : "ads"} <span className="ml-2 text-xs font-normal text-slate-400">results = {data?.resultAction}</span></span>} actions={<>
        <Input placeholder="Filter by name" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 w-48 py-1 text-xs" />
        <Input type="number" placeholder="Min spend" value={minSpend || ""} onChange={(e) => setMinSpend(Number(e.target.value))} className="h-8 w-28 py-1 text-xs" />
      </>}>
        <ErrorBox>{error}</ErrorBox>
        {loading ? <div className="p-6"><Spinner /></div> : !rows.length ? <Empty icon={<BarChart3 className="h-8 w-8" />} title="No data for this period" /> : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  <th className="p-3 pl-5">Creative</th>
                  {COLS.map((c) => (
                    <th key={c.key} className="cursor-pointer p-3 text-right hover:text-slate-900" onClick={() => setSort({ key: c.key, dir: sort.key === c.key ? (sort.dir === 1 ? -1 : 1) : -1 })}>
                      <span className="inline-flex items-center gap-1">{c.label}{sort.key === c.key && (sort.dir === -1 ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id + r.name} className="border-b border-slate-100 transition hover:bg-slate-50/70">
                    <td className="p-3 pl-5">
                      <div className="flex items-center gap-3">
                        {r.thumb ? <img src={r.thumb} alt="" className="h-11 w-11 rounded-xl object-cover ring-1 ring-slate-200" /> : <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200" />}
                        <div className="min-w-0"><p className="max-w-[340px] truncate font-medium" title={r.name}>{r.name}</p><p className="text-xs text-slate-500">{r.ads ? `${r.ads} ad(s) · ` : `${r.adset} · `}<Badge tone={r.status === "ACTIVE" ? "ACTIVE" : "PAUSED"}>{r.status === "ACTIVE" ? "Active" : "Paused"}</Badge></p></div>
                      </div>
                    </td>
                    {COLS.map((c) => <td key={c.key} className="p-3 text-right tabular-nums"><span className={cx("rounded px-1.5 py-0.5", tone(c, r[c.key]))}>{c.fmt(r[c.key], cur)}</span></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Green / red = at least 20% better / worse than the median creative in this view. Hook rate = 3-second video views ÷ impressions. Hold rate = ThruPlays ÷ impressions.</p>
    </div>
  );
}
