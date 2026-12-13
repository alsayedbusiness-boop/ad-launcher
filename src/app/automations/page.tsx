"use client";
import { useState } from "react";
import { Bolt, Play, Plus, Trash2, FlaskConical } from "lucide-react";
import { api, Badge, Button, Card, Empty, ErrorBox, fmtDate, Input, Label, Modal, PageHeader, Select, Spinner, Toggle, useApi, useToast } from "@/components/ui";
import { describeRule, METRIC_LABELS, type RuleConfig } from "@/lib/rules-shared";

const TEMPLATES: { name: string; config: RuleConfig }[] = [
  { name: "Pause ads without sales", config: { metric: "cpa", operator: "gt", value: 9999999, minSpend: 50, window: "last_3d", action: "pause" } },
  { name: "Pause high CPA", config: { metric: "cpa", operator: "gt", value: 40, minSpend: 60, window: "last_3d", action: "pause" } },
  { name: "Pause low ROAS", config: { metric: "roas", operator: "lt", value: 1, minSpend: 100, window: "last_7d", action: "pause" } },
  { name: "Flag weak hooks", config: { metric: "hookRate", operator: "lt", value: 20, minSpend: 30, window: "last_3d", action: "notify" } },
];

export default function Automations() {
  const { data, loading, error, reload } = useApi<{ data: any[]; runs: any[] }>("/api/rules");
  const clients = useApi<{ data: any[] }>("/api/clients");
  const status = useApi<any>("/api/status");
  const [edit, setEdit] = useState<any | null>(null);
  const [test, setTest] = useState<{ rule: any; hits: any[] | null; err?: string } | null>(null);
  const toast = useToast();
  const cname = (id: string) => clients.data?.data.find((c) => c.id === id)?.name || "Not set";
  return (
    <div>
      <PageHeader title="Automations" subtitle="Set rules to flag or pause ads based on performance" actions={<Button variant="primary" onClick={() => setEdit({ name: "", client_id: clients.data?.data[0]?.id || "", config: TEMPLATES[1].config })}><Plus className="h-4 w-4" /> New rule</Button>} />
      {status.data && !status.data.config.cron && <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">The scheduler is not set up yet, so rules only run when you click “Run now”. See SETUP.md step 7.</div>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(18rem,1fr)]">
        <Card pad={false} title="Rules">
          {error ? <ErrorBox>{error}</ErrorBox> : loading ? <div className="p-6"><Spinner /></div> : !data?.data.length ? <Empty icon={<Bolt className="h-8 w-8" />} title="No rules yet">Start from a template: “Pause ads with no sales after spending 50”.</Empty> : (
            <ul className="divide-y divide-slate-100">
              {data.data.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-4">
                  <Toggle name={`Enable ${r.name}`} checked={r.enabled} onChange={async (v) => { await api(`/api/rules/${r.id}`, { method: "PATCH", body: { enabled: v } }); reload(); }} />
                  <div className="min-w-0 flex-1 basis-[70%] sm:basis-52">
                    <p className="text-sm font-semibold">{r.name} <span className="font-normal text-slate-400">· {cname(r.client_id)}</span></p>
                    <p className="text-xs text-slate-500">{describeRule(r.config)} · last run {fmtDate(r.last_run_at)}</p>
                  </div>
                  <Button size="sm" onClick={async () => { setTest({ rule: r, hits: null }); try { const x = await api(`/api/rules/${r.id}/test`, { method: "POST", body: { apply: false } }); setTest({ rule: r, hits: x.data }); } catch (e: any) { setTest({ rule: r, hits: [], err: e.message }); } }}><FlaskConical className="h-3.5 w-3.5" /> Test</Button>
                  <Button size="sm" onClick={() => setEdit(r)}>Edit</Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete ${r.name}`} onClick={async () => { if (confirm("Delete this rule?")) { await api(`/api/rules/${r.id}`, { method: "DELETE" }); reload(); } }}><Trash2 className="h-3.5 w-3.5" /></Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card pad={false} title="Recent actions">
          {!data?.runs.length ? <p className="p-4 text-sm text-slate-500">Rule activity will appear here.</p> : (
            <ul className="scroll-thin max-h-[520px] divide-y divide-slate-100 overflow-y-auto">
              {data.runs.map((x) => <li key={x.id} className="px-4 py-2.5 text-xs"><p className="flex items-center gap-2"><Badge tone={x.action === "pause" ? "error" : "scheduled"}>{x.action === "pause" ? "paused" : "flagged"}</Badge><span className="truncate font-medium">{x.ad_name}</span></p><p className="mt-0.5 text-slate-500">{x.detail} · {fmtDate(x.created_at)}</p></li>)}
            </ul>
          )}
        </Card>
      </div>
      <RuleEditor rule={edit} clients={clients.data?.data || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); toast("Rule saved"); }} />
      <Modal open={!!test} onClose={() => setTest(null)} title={`Test: ${test?.rule.name}`} wide footer={<>
        <Button onClick={() => setTest(null)}>Close</Button>
        <Button variant="primary" disabled={!test?.hits?.length} onClick={async () => { const x = await api(`/api/rules/${test!.rule.id}/test`, { method: "POST", body: { apply: true } }); toast(`${test!.rule.config.action === "pause" ? "Paused" : "Flagged"} ${x.data.length} ${x.data.length === 1 ? "ad" : "ads"}`); setTest(null); reload(); }}><Play className="h-4 w-4" /> Run now on {test?.hits?.length || 0} {test?.hits?.length === 1 ? "ad" : "ads"}</Button>
      </>}>
        {!test?.hits ? <Spinner /> : test.err ? <p className="text-sm text-red-600">{test.err}</p> : !test.hits.length ? <p className="text-sm text-slate-600">No active ads match this rule right now.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[28rem] text-sm"><thead><tr className="text-left text-xs text-slate-500"><th className="py-1">Ad</th><th>Spend</th><th>Results</th><th>CPA</th><th>ROAS</th></tr></thead>
            <tbody>{test.hits.map((h) => <tr key={h.id} className="border-t border-slate-100"><td className="py-1.5 pr-2">{h.name}</td><td>{h.spend.toFixed(2)}</td><td>{h.results}</td><td>{h.cpa ? h.cpa.toFixed(2) : "Not set"}</td><td>{h.roas ? h.roas.toFixed(2) : "Not set"}</td></tr>)}</tbody></table></div>
        )}
      </Modal>
    </div>
  );
}

function RuleEditor({ rule, clients, onClose, onSaved }: { rule: any | null; clients: any[]; onClose: () => void; onSaved: () => void }) {
  const [r, setR] = useState<any>(null);
  if (rule && (!r || r.__src !== rule)) setR({ ...rule, config: { ...rule.config }, __src: rule });
  if (!rule || !r) return null;
  const c: RuleConfig = r.config;
  const setC = (p: Partial<RuleConfig>) => setR({ ...r, config: { ...c, ...p } });
  return (
    <Modal open onClose={() => { setR(null); onClose(); }} wide title={r.id ? "Edit rule" : "New rule"} footer={<><Button onClick={() => { setR(null); onClose(); }}>Cancel</Button><Button variant="primary" onClick={async () => {
      const body = { name: r.name || describeRule(c), client_id: r.client_id, config: c };
      if (r.id) await api(`/api/rules/${r.id}`, { method: "PATCH", body }); else await api("/api/rules", { method: "POST", body });
      setR(null); onSaved();
    }}>Save rule</Button></>}>
      {!r.id && <div className="mb-4 flex flex-wrap gap-2">{TEMPLATES.map((t) => <Button key={t.name} size="sm" onClick={() => setR({ ...r, name: t.name, config: { ...t.config } })}>{t.name}</Button>)}</div>}
      <div className="grid gap-3 md:grid-cols-2">
        <div><Label htmlFor="automations-name">Name</Label><Input id="automations-name" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></div>
        <div><Label htmlFor="automations-client">Client</Label><Select id="automations-client" value={r.client_id} onChange={(e) => setR({ ...r, client_id: e.target.value })}>{clients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></div>
        <div><Label htmlFor="automations-when">When</Label><Select id="automations-when" value={c.metric} onChange={(e) => setC({ metric: e.target.value as any })}>{Object.entries(METRIC_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label htmlFor="automations-is">is</Label><Select id="automations-is" value={c.operator} onChange={(e) => setC({ operator: e.target.value as any })}><option value="gt">greater than</option><option value="lt">less than</option></Select></div>
          <div><Label htmlFor="automations-value">Value</Label><Input id="automations-value" type="number" value={c.value} onChange={(e) => setC({ value: Number(e.target.value) })} /></div>
        </div>
        <div><Label htmlFor="automations-only-after-spend-of-at-least">Only after spend of at least</Label><Input id="automations-only-after-spend-of-at-least" type="number" value={c.minSpend} onChange={(e) => setC({ minSpend: Number(e.target.value) })} /></div>
        <div><Label htmlFor="automations-looking-at">Looking at</Label><Select id="automations-looking-at" value={c.window} onChange={(e) => setC({ window: e.target.value as any })}><option value="today">Today</option><option value="last_3d">Last 3 days</option><option value="last_7d">Last 7 days</option><option value="last_14d">Last 14 days</option></Select></div>
        <div><Label htmlFor="automations-then">Then</Label><Select id="automations-then" value={c.action} onChange={(e) => setC({ action: e.target.value as any })}><option value="pause">Pause the ad</option><option value="notify">Only flag it (no change)</option></Select></div>
        <div><Label htmlFor="automations-only-campaigns-whose-name-contains">Only campaigns whose name contains</Label><Input id="automations-only-campaigns-whose-name-contains" value={c.campaignContains || ""} onChange={(e) => setC({ campaignContains: e.target.value })} placeholder="optional, e.g. TESTING" /></div>
      </div>
      <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{describeRule(c)}. Tip: “Cost per result greater than a very high number” catches ads with zero results after the minimum spend.</p>
    </Modal>
  );
}
