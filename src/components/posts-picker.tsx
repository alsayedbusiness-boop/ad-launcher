"use client";
import { useEffect, useState } from "react";
import { api, Button, cx, ErrorBox, Modal, Spinner } from "./ui";

export function PostsPicker({ open, onClose, pageId, onPick }: { open: boolean; onClose: () => void; pageId: string; onPick: (posts: { objectStoryId: string; label: string }[]) => void }) {
  const [posts, setPosts] = useState<any[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open || !pageId) return;
    setLoading(true); setErr(""); setSel(new Set());
    api(`/api/meta/posts?page=${pageId}`).then((r) => setPosts(r.data)).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  }, [open, pageId]);
  const label = (p: any) => (p.message || "Post").slice(0, 40).replace(/\s+/g, "-");
  return (
    <Modal
      open={open} onClose={onClose} wide title="Launch from existing posts (keeps likes & comments)"
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!sel.size && !manual.trim()} onClick={() => {
          const picked = posts.filter((p) => sel.has(p.id)).map((p) => ({ objectStoryId: p.id, label: label(p) }));
          const extra = manual.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean).map((id) => ({ objectStoryId: id.includes("_") ? id : `${pageId}_${id}`, label: `post-${id.split("_").pop()}` }));
          onPick([...picked, ...extra]); onClose();
        }}>Add posts</Button>
      </>}
    >
      {!pageId && <ErrorBox>Choose a Facebook Page first.</ErrorBox>}
      <ErrorBox>{err}</ErrorBox>
      <label className="mb-1 block text-xs font-semibold text-slate-600">Paste post IDs (one per line, e.g. 1234567890 or PAGEID_1234567890)</label>
      <textarea className="mb-4 w-full rounded-lg border border-slate-200 p-2 text-sm" rows={2} value={manual} onChange={(e) => setManual(e.target.value)} />
      {loading ? <Spinner /> : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {posts.map((p) => (
            <button key={p.id} onClick={() => { const s = new Set(sel); s.has(p.id) ? s.delete(p.id) : s.add(p.id); setSel(s); }} className={cx("overflow-hidden rounded-lg border-2 text-left", sel.has(p.id) ? "border-brand-600" : "border-slate-200")}>
              {p.full_picture ? <img src={p.full_picture} alt="" className="aspect-square w-full object-cover" /> : <div className="aspect-square w-full bg-slate-100" />}
              <div className="p-2 text-xs"><p className="line-clamp-2">{p.message || "(no text)"}</p><p className="mt-1 text-slate-400">{p.created_time?.slice(0, 10)}</p></div>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
