"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Folder, HardDrive, Image as ImageIcon, Search, Users, Video } from "lucide-react";
import { api, Button, cx, ErrorBox, Input, Modal, Spinner } from "./ui";

export type DriveItem = {
  id: string; name: string; mimeType: string; size?: string;
  imageMediaMetadata?: { width: number; height: number };
  videoMediaMetadata?: { width: number; height: number; durationMillis: string };
};
const isFolder = (f: DriveItem) => f.mimeType === "application/vnd.google-apps.folder";
const isMedia = (f: DriveItem) => f.mimeType.startsWith("image/") || f.mimeType.startsWith("video/");

export function DrivePicker({
  open, onClose, onPick, startFolder, single, imagesOnly,
}: {
  open: boolean; onClose: () => void; onPick: (files: DriveItem[], folder?: { id: string; name: string }) => void;
  startFolder?: { id: string; name: string } | null; single?: boolean; imagesOnly?: boolean;
}) {
  const [trail, setTrail] = useState<{ id: string; name: string }[]>([]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [drives, setDrives] = useState<{ id: string; name: string }[]>([]);
  const [sel, setSel] = useState<Map<string, DriveItem>>(new Map());
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const cur = trail[trail.length - 1];
  async function load(folder: string) {
    setLoading(true); setErr("");
    try { setItems((await api(`/api/drive/list?folder=${encodeURIComponent(folder)}`)).data); }
    catch (e: any) { setErr(e.message); setItems([]); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    if (!open) return;
    setSel(new Map()); setQ("");
    const start = startFolder?.id ? [{ id: "root", name: "My Drive" }, startFolder] : [{ id: "root", name: "My Drive" }];
    setTrail(start);
    load(start[start.length - 1].id);
    api("/api/drive/drives").then((r) => setDrives(r.data)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const open_ = (f: { id: string; name: string }, reset = false) => {
    const t = reset ? [f] : [...trail, f];
    setTrail(t); load(f.id);
  };
  const search = async () => {
    if (!q.trim()) return load(cur.id);
    setLoading(true);
    try { setItems((await api(`/api/drive/search?q=${encodeURIComponent(q)}`)).data); setTrail([{ id: "root", name: "My Drive" }, { id: cur?.id, name: `Search: ${q}` }]); }
    catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  };
  const visible = useMemo(() => items.filter((f) => isFolder(f) || (imagesOnly ? f.mimeType.startsWith("image/") : isMedia(f))), [items, imagesOnly]);
  const media = visible.filter((f) => !isFolder(f));
  const toggle = (f: DriveItem) => {
    const m = new Map(single ? [] : sel);
    if (sel.has(f.id)) m.delete(f.id); else m.set(f.id, f);
    setSel(m);
  };

  return (
    <Modal
      open={open} onClose={onClose} wide="xl"
      title={<span className="flex items-center gap-2"><HardDrive className="h-4 w-4 text-brand-600" /> Google Drive</span>}
      footer={
        <>
          <span className="mr-auto text-sm text-slate-500">{sel.size} selected</span>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!sel.size} onClick={() => { onPick([...sel.values()], cur?.id !== "root" && cur?.id !== "shared" ? cur : undefined); onClose(); }}>
            Add {sel.size || ""} {single ? "file" : sel.size === 1 ? "creative" : "creatives"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 md:flex-row">
        <div className="grid grid-cols-2 gap-1 md:block md:w-44 md:shrink-0 md:space-y-1 text-sm">
          <button onClick={() => open_({ id: "root", name: "My Drive" }, true)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-100"><HardDrive className="h-4 w-4" /> My Drive</button>
          <button onClick={() => open_({ id: "shared", name: "Shared with me" }, true)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-100"><Users className="h-4 w-4" /> Shared with me</button>
          {startFolder?.id && (
            <button onClick={() => { setTrail([{ id: "root", name: "My Drive" }, startFolder]); load(startFolder.id); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-100"><Folder className="h-4 w-4 text-brand-600" /> <span className="truncate">{startFolder.name}</span></button>
          )}
          {drives.length > 0 && <p className="px-2 pt-3 text-xs font-semibold uppercase text-slate-400">Shared drives</p>}
          {drives.map((d) => (
            <button key={d.id} onClick={() => open_(d, true)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-slate-100"><Users className="h-4 w-4" /> <span className="truncate">{d.name}</span></button>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative flex-1 basis-44">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input aria-label="Search Drive" className="pl-9" placeholder="Search all of Drive by file name…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
            </div>
            <Button onClick={search}>Search</Button>
            {!single && media.length > 0 && (
              <Button onClick={() => { const m = new Map(sel); const all = media.every((f) => m.has(f.id)); media.forEach((f) => (all ? m.delete(f.id) : m.set(f.id, f))); setSel(m); }}>
                {media.every((f) => sel.has(f.id)) ? "Deselect all" : `Select all (${media.length})`}
              </Button>
            )}
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-1 text-sm text-slate-500">
            {trail.map((t, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                <button className={cx("hover:text-slate-900", i === trail.length - 1 && "font-semibold text-slate-800")} onClick={() => { const nt = trail.slice(0, i + 1); setTrail(nt); load(t.id); }}>{t.name}</button>
              </span>
            ))}
          </div>
          <ErrorBox>{err}</ErrorBox>
          {loading ? <div className="flex justify-center py-16"><Spinner /></div> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {visible.map((f) =>
                isFolder(f) ? (
                  <button key={f.id} onClick={() => open_(f)} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-left text-sm hover:border-brand-500">
                    <Folder className="h-5 w-5 shrink-0 text-brand-600" /> <span className="truncate">{f.name}</span>
                  </button>
                ) : (
                  <button key={f.id} aria-pressed={sel.has(f.id)} onClick={() => toggle(f)} className={cx("group relative overflow-hidden rounded-lg border-2 bg-slate-100 text-left", sel.has(f.id) ? "border-brand-600" : "border-transparent hover:border-slate-300")}>
                    <div className="flex aspect-square items-center justify-center bg-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/drive/thumb/${f.id}`} alt="" loading="lazy" className="h-full w-full object-contain" />
                    </div>
                    <div className="flex items-center gap-1 px-2 py-1.5 text-xs">
                      {f.mimeType.startsWith("video") ? <Video className="h-3.5 w-3.5 shrink-0 text-slate-500" /> : <ImageIcon className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
                      <span className="truncate">{f.name}</span>
                    </div>
                    {sel.has(f.id) && <div className="absolute right-1.5 top-1.5 rounded-full bg-action p-0.5 text-white"><Check className="h-3.5 w-3.5" /></div>}
                  </button>
                ),
              )}
              {!visible.length && <p className="col-span-full py-10 text-center text-sm text-slate-500">No folders, images or videos here.</p>}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// Lightweight folder chooser (used in client settings).
export function FolderPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (f: { id: string; name: string }) => void }) {
  const [trail, setTrail] = useState<{ id: string; name: string }[]>([{ id: "root", name: "My Drive" }]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [drives, setDrives] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const load = async (id: string) => {
    setLoading(true); setErr("");
    try { setItems((await api(`/api/drive/list?folder=${id}`)).data.filter(isFolder)); } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  };
  useEffect(() => { if (open) { setTrail([{ id: "root", name: "My Drive" }]); load("root"); api("/api/drive/drives").then((r) => setDrives(r.data)).catch(() => {}); } }, [open]);
  const cur = trail[trail.length - 1];
  return (
    <Modal open={open} onClose={onClose} title="Choose a Drive folder" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={cur.id === "root" || cur.id === "shared"} onClick={() => { onPick(cur); onClose(); }}>Use “{cur.name}”</Button></>}>
      <div className="mb-2 flex flex-wrap gap-1 text-sm text-slate-500">
        {trail.map((t, i) => <button key={i} className="hover:text-slate-900" onClick={() => { setTrail(trail.slice(0, i + 1)); load(t.id); }}>{i > 0 && "/ "}{t.name}</button>)}
      </div>
      <ErrorBox>{err}</ErrorBox>
      {loading ? <Spinner /> : (
        <div className="space-y-1">
          {trail.length === 1 && trail[0].id === "root" && <button onClick={() => { setTrail([{ id: "shared", name: "Shared with me" }]); load("shared"); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-100"><Users className="h-4 w-4 text-brand-600" /> Shared with me</button>}
          {trail.length === 1 && trail[0].id === "root" && drives.map((d) => <button key={d.id} onClick={() => { setTrail([d]); load(d.id); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-100"><Users className="h-4 w-4" /> {d.name}</button>)}
          {items.map((f) => <button key={f.id} onClick={() => { setTrail([...trail, f]); load(f.id); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-slate-100"><Folder className="h-4 w-4 text-brand-600" /> {f.name}</button>)}
          {!items.length && <p className="py-4 text-sm text-slate-500">No sub-folders here.{trail[0].id === "root" && trail.length === 1 ? " Client folders shared with you are under “Shared with me”." : ""}</p>}
        </div>
      )}
    </Modal>
  );
}
