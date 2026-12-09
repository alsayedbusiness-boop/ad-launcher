"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { api, Button, Modal } from "./ui";

type P = { status: string; total: number; done: number; errors: number; assets: { total: number; ready: number; processing: number }; waiting: boolean };

// Keeps calling the step endpoint until the batch is finished. Safe to close: the cron job continues it.
export async function runBatch(id: string, onProgress: (p: P) => void, first?: P, signal?: { stop: boolean }) {
  let p = first;
  if (p) onProgress(p);
  while (!signal?.stop) {
    if (p && !["launching"].includes(p.status)) return p;
    if (p?.waiting) await new Promise((r) => setTimeout(r, 4000));
    p = await api<P>(`/api/batches/${id}/step`, { method: "POST" });
    onProgress(p);
  }
  return p;
}

export function LaunchProgress({ batchId, start, onFinished, onClose }: { batchId: string | null; start: boolean; onFinished: (p: P) => void; onClose: () => void }) {
  const [p, setP] = useState<P | null>(null);
  const [err, setErr] = useState("");
  const signal = useRef({ stop: false });
  useEffect(() => {
    if (!batchId || !start) return;
    signal.current = { stop: false };
    setErr(""); setP(null);
    (async () => {
      try {
        const first = await api<P>(`/api/batches/${batchId}/launch`, { method: "POST" });
        const last = await runBatch(batchId, setP, first, signal.current);
        if (last && !signal.current.stop) onFinished(last);
      } catch (e: any) { setErr(e.message); }
    })();
    return () => { signal.current.stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId, start]);
  const finished = p && p.status !== "launching";
  const pct = p ? Math.round(((p.done + p.errors) / Math.max(1, p.total)) * 70 + (p.assets.ready / Math.max(1, p.assets.total)) * 30) : 0;
  return (
    <Modal open={start} onClose={onClose} title="Launching" footer={<Button onClick={onClose}>{finished || err ? "Close" : "Run in background"}</Button>}>
      {err ? (
        <div className="flex items-start gap-3 text-sm text-red-700"><XCircle className="h-5 w-5 shrink-0" /> {err}</div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            {finished ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <Loader2 className="h-6 w-6 animate-spin text-brand-600" />}
            <div>
              <p className="font-semibold">{finished ? "Finished" : p?.assets.processing ? "Meta is processing videos…" : "Uploading media and creating ads…"}</p>
              <p className="text-sm text-slate-500">{p ? `${p.assets.ready}/${p.assets.total} media uploaded · ${p.done}/${p.total} ads created${p.errors ? ` · ${p.errors} failed` : ""}` : "Starting…"}</p>
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-600 transition-all" style={{ width: `${finished ? 100 : pct}%` }} /></div>
          <p className="text-xs text-slate-500">Files go straight from Google Drive to Meta, nothing is downloaded to your computer. If you close this window, the launch keeps going in the background (when the scheduler is set up) or continues when you open the batch.</p>
        </div>
      )}
    </Modal>
  );
}
