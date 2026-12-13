"use client";
import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock, Copy, ExternalLink, Eye, Layers, Link2, Loader2, RotateCcw, XCircle } from "lucide-react";
import { adsManagerUrl, api, Badge, Button, Card, cx, ErrorBox, fmtDate, Modal, PageHeader, Spinner, Stat, useApi, useToast } from "@/components/ui";
import { runBatch } from "@/components/launch-runner";

export default function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, loading, reload } = useApi<any>(`/api/batches/${id}`, [id]);
  const [tab, setTab] = useState<"ads" | "logs">("ads");
  const [running, setRunning] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const toast = useToast();
  const [retrying, setRetrying] = useState<string | null>(null);
  // Retry failed ads only (one, or all of them); created ads are left alone.
  const retry = async (itemIds?: string[]) => {
    setRetrying(itemIds?.[0] || "all");
    try { await api(`/api/batches/${id}/retry`, { method: "POST", body: { itemIds } }); reload(); }
    catch (e: any) { toast(e.message, "err"); } finally { setRetrying(null); }
  };
  const stop = useRef({ stop: false });

  // Resume a launch that is still in progress.
  useEffect(() => {
    if (data?.data?.status !== "launching" || running) return;
    setRunning(true);
    stop.current = { stop: false };
    runBatch(id, () => reload(), undefined, stop.current).finally(() => { setRunning(false); reload(); });
    return () => { stop.current.stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.data?.status]);

  if (loading && !data) return <Spinner />;
  if (!data) return <ErrorBox>{error || "Batch unavailable."} <Link href="/batches" className="underline">Return to batches</Link></ErrorBox>;
  const b = data.data, items: any[] = data.items, logs: any[] = data.logs;
  const cfg = b.config;
  const done = items.filter((i) => i.status === "done");
  const errors = items.filter((i) => i.status === "error");
  return (
    <div>
      <Link href="/batches" className="mb-3 inline-block text-sm font-medium text-brand-600 hover:underline">Back to batches</Link>
      <PageHeader
        title={b.name}
        subtitle={<span className="flex flex-wrap items-center gap-2">{cfg.clientName} · <Badge tone={b.status}>{b.status}</Badge>{b.launched_at && ` · launched ${fmtDate(b.launched_at)}`}{b.finished_at && ` · finished ${fmtDate(b.finished_at)}`}</span>}
        actions={<>
          {errors.length > 0 && b.status !== "launching" && <Button loading={retrying === "all"} onClick={() => retry()}><RotateCcw className="h-4 w-4" /> Retry {errors.length} failed</Button>}
          <Button onClick={async () => { const r = await api(`/api/batches/${id}/share`, { method: "POST" }); const url = `${location.origin}/share/${r.token}`; navigator.clipboard.writeText(url); toast("Client preview link copied"); }}><Link2 className="h-4 w-4" /> Share preview</Button>
          <Button onClick={async () => { const r = await api(`/api/batches/${id}/duplicate`, { method: "POST" }); location.href = `/launch?batch=${r.data.id}`; }}><Copy className="h-4 w-4" /> Reuse as draft</Button>
          <a href={adsManagerUrl(cfg.adAccountId, done.map((d) => d.ad_id))} target="_blank" rel="noreferrer" className="btn btn-primary"><ExternalLink className="h-4 w-4" /> Open in Ads Manager</a>
        </>}
      />
      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 xl:grid-cols-4 [&>div]:bg-surface">
        <Stat label="Ads created" value={`${done.length}/${items.length}`} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
        <Stat label="Failed" value={errors.length} icon={<AlertCircle className="h-5 w-5" />} tone={errors.length ? "rose" : "slate"} />
        <Stat label="Ad sets" value={cfg.adsets?.length || 0} icon={<Layers className="h-5 w-5" />} tone="sky" />
        <Stat label="Status at launch" value={cfg.goLiveAt ? (b.went_live ? "Live" : "Scheduled") : cfg.status === "ACTIVE" ? "Active" : "Paused"} sub={cfg.goLiveAt && !b.went_live ? fmtDate(cfg.goLiveAt) : undefined} icon={<Clock className="h-5 w-5" />} tone="amber" />
      </div>
      {running && <div className="mb-4 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700"><Loader2 className="h-4 w-4 animate-spin" /> Launch in progress… this page updates by itself.</div>}
      <Card pad={false} title={
        <div className="flex gap-4">
          {(["ads", "logs"] as const).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} className={cx("text-sm", tab === t ? "font-semibold text-slate-900" : "font-normal text-slate-500")}>{t === "ads" ? `Ads (${items.length})` : `Log (${logs.length})`}</button>)}
        </div>
      }>
        {tab === "ads" ? (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-medium uppercase tracking-wide text-slate-500"><th className="p-3">#</th><th className="p-3">Ad name</th><th className="p-3">Ad set</th><th className="p-3">Status</th><th className="p-3">Ad ID</th><th /></tr></thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-b border-slate-100 align-top">
                  <td className="p-3 text-slate-400">{it.idx + 1}</td>
                  <td className="p-3"><p className="break-all font-medium">{it.ad_name}</p>{it.error && <p className="mt-1 text-xs text-red-600">{it.error}</p>}</td>
                  <td className="p-3 text-slate-600">{it.adset_name}</td>
                  <td className="p-3">{it.status === "done" ? <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-4 w-4" /> Created</span> : it.status === "error" ? <span className="flex items-center gap-1 text-red-600"><XCircle className="h-4 w-4" /> Failed</span> : <span className="flex items-center gap-1 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Pending</span>}</td>
                  <td className="p-3 font-mono text-xs text-slate-600">{it.ad_id || "Not set"}</td>
                  <td className="p-3 text-right">
                    {it.ad_id && <Button size="sm" variant="ghost" onClick={() => setPreview(it.ad_id)}><Eye className="h-3.5 w-3.5" /> Preview</Button>}
                    {it.status === "error" && !it.ad_id && b.status !== "launching" && <Button size="sm" loading={retrying === it.id} disabled={!!retrying} onClick={() => retry([it.id])}><RotateCcw className="h-3.5 w-3.5" /> Retry</Button>}
                  </td>
                </tr>
              ))}
              {!items.length && <tr><td colSpan={6} className="p-6 text-center text-slate-500">Not launched yet.</td></tr>}
            </tbody>
          </table>
        ) : (
          <div className="scroll-thin max-h-[560px] overflow-y-auto p-4 font-mono text-xs">
            {logs.map((l) => <p key={l.id} className={cx("py-0.5", l.level === "error" ? "text-red-600" : l.level === "warn" ? "text-amber-700" : "text-slate-600")}><span className="text-slate-400">{new Date(l.created_at).toLocaleTimeString()}</span> {l.message}</p>)}
          </div>
        )}
      </Card>
      <MetaPreview adId={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

function MetaPreview({ adId, onClose }: { adId: string | null; onClose: () => void }) {
  const [format, setFormat] = useState("MOBILE_FEED_STANDARD");
  const { data, loading, error } = useApi<{ html: string }>(adId ? `/api/meta/preview?ad=${adId}&format=${format}` : null, [adId, format]);
  const src = data?.html?.match(/src="([^"]+)"/)?.[1]?.replace(/&amp;/g, "&");
  return (
    <Modal open={!!adId} onClose={onClose} title="Meta preview" wide>
      <div className="mb-3 flex flex-wrap gap-1">
        {["MOBILE_FEED_STANDARD", "INSTAGRAM_STANDARD", "INSTAGRAM_STORY", "INSTAGRAM_REELS", "FACEBOOK_STORY_MOBILE", "FACEBOOK_REELS_MOBILE"].map((f) => (
          <button key={f} onClick={() => setFormat(f)} className={cx("rounded px-2 py-1 text-xs", format === f ? "bg-action text-white" : "bg-slate-100")}>{f.replace(/_/g, " ").toLowerCase()}</button>
        ))}
      </div>
      {loading ? <Spinner /> : error ? <p className="text-sm text-red-600">{error}</p> : src ? <iframe src={src} className="mx-auto h-[640px] w-[360px] rounded-lg border" /> : <div className="text-sm" dangerouslySetInnerHTML={{ __html: data?.html || "" }} />}
    </Modal>
  );
}
