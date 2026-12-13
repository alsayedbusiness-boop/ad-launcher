"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Folder, Plus, Users } from "lucide-react";
import { api, Badge, Button, Card, Empty, ErrorBox, Input, Label, Modal, PageHeader, Select, Spinner, Toggle, useApi, useToast } from "@/components/ui";
import { FolderPicker } from "@/components/drive-picker";
import { CTAS, ENHANCEMENTS } from "@/lib/creative";

const RESULT_ACTIONS = [
  ["purchase", "Purchases"], ["lead", "Leads"], ["complete_registration", "Registrations"], ["add_to_cart", "Add to cart"],
  ["initiate_checkout", "Checkouts"], ["app_install", "App installs"], ["link_click", "Link clicks"],
];

export default function Clients() {
  const { data, loading, error, reload } = useApi<{ data: any[] }>("/api/clients");
  const [edit, setEdit] = useState<any | null>(null);
  return (
    <div>
      <PageHeader title="Clients" subtitle="Manage ad accounts, Drive folders and launch defaults" actions={<Button variant="primary" onClick={() => setEdit({ name: "", defaults: {} })}><Plus className="h-4 w-4" /> Add client</Button>} />
      {error ? <ErrorBox>{error}</ErrorBox> : loading ? <Spinner /> : !data?.data.length ? <Card><Empty icon={<Users className="h-8 w-8" />} title="No clients yet">Add a client to save its ad account, Page and default settings.</Empty></Card> : (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {data.data.map((c) => (
            <Card key={c.id} title={<span className="flex items-center gap-2">{c.name}{c.archived && <Badge>archived</Badge>}</span>} actions={<>
              <Button size="sm" onClick={() => setEdit(c)}>Edit</Button>
              <Link href={`/launch?client=${c.id}`} className="btn btn-secondary btn-sm">Launch <ArrowUpRight size={15} /></Link>
            </>}>
              <dl className="grid grid-cols-[minmax(5rem,32%)_1fr] gap-x-3 gap-y-3 text-sm [&>dd]:font-medium">
                <dt className="text-slate-500">Ad account</dt><dd className="truncate">{c.ad_account_name || c.ad_account_id || "Not set"}</dd>
                <dt className="text-slate-500">Page</dt><dd className="truncate">{c.page_name || "Not set"}</dd>
                <dt className="text-slate-500">Instagram</dt><dd className="truncate">{c.ig_username ? `@${c.ig_username}` : "Not set"}</dd>
                <dt className="text-slate-500">Drive folder</dt><dd className="truncate">{c.drive_folder_name || "Not set"}</dd>
                <dt className="text-slate-500">Naming</dt><dd className="truncate font-mono text-xs">{c.defaults?.naming || "default"}</dd>
              </dl>
            </Card>
          ))}
        </div>
      )}
      <ClientEditor client={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />
    </div>
  );
}

function ClientEditor({ client, onClose, onSaved }: { client: any | null; onClose: () => void; onSaved: () => void }) {
  const [c, setC] = useState<any>(null);
  const [folderOpen, setFolderOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toast = useToast();
  useEffect(() => { setC(client ? { ...client, defaults: { ...(client.defaults || {}) } } : null); setErr(""); }, [client]);
  const accounts = useApi<{ data: any[] }>(client ? "/api/meta/accounts" : null, [!!client]);
  const pages = useApi<{ data: any[]; pixels: any[] }>(c?.ad_account_id ? `/api/meta/pages?account=${c.ad_account_id}` : null, [c?.ad_account_id]);
  const [igLookup, setIgLookup] = useState("");
  const [igPaste, setIgPaste] = useState("");
  useEffect(() => { setIgLookup(client?.ig_user_id || ""); setIgPaste(""); }, [client]);
  const igs = useApi<{ data: { id: string; username: string; source: string }[]; notes?: string[] }>(c?.ad_account_id && c?.page_id ? `/api/meta/instagram?account=${c.ad_account_id}&page=${c.page_id}${igLookup ? `&id=${encodeURIComponent(igLookup)}` : ""}` : null, [c?.ad_account_id, c?.page_id, igLookup]);
  // After a lookup, select the account and use its real @username.
  useEffect(() => {
    const a = igLookup && igs.data?.data.find((x) => x.id === igLookup);
    if (a) setC((cur: any) => (cur && (cur.ig_user_id !== a.id || cur.ig_username !== a.username) ? { ...cur, ig_user_id: a.id, ig_username: a.username } : cur));
  }, [igs.data, igLookup]);
  if (!c) return null;
  const d = c.defaults;
  const setD = (p: any) => setC({ ...c, defaults: { ...d, ...p } });
  return (
    <Modal open={!!client} onClose={onClose} wide title={c.id ? `Edit ${c.name}` : "Add client"} footer={<>
      {c.id && <Button variant="danger" className="mr-auto" onClick={async () => { await api(`/api/clients/${c.id}`, { method: "PATCH", body: { archived: !c.archived } }); onSaved(); }}>{c.archived ? "Unarchive" : "Archive"}</Button>}
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" loading={busy} onClick={async () => {
        setBusy(true); setErr("");
        try {
          const body = { ...c };
          if (c.id) await api(`/api/clients/${c.id}`, { method: "PATCH", body }); else await api("/api/clients", { method: "POST", body });
          toast("Client saved"); onSaved();
        } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
      }}>Save client</Button>
    </>}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2"><Label htmlFor="clients-client-name">Client name</Label><Input id="clients-client-name" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="e.g. Acme Skincare" /></div>
        <div>
          <Label htmlFor="clients-ad-account" hint={accounts.loading ? "loading…" : undefined}>Ad account</Label>
          <Select id="clients-ad-account" value={c.ad_account_id || ""} onChange={(e) => { const a = accounts.data?.data.find((x) => x.id === e.target.value); setC({ ...c, ad_account_id: e.target.value, ad_account_name: a?.name, currency: a?.currency, page_id: "", page_name: "" }); }}>
            <option value="">Choose…</option>
            {(accounts.data?.data || (c.ad_account_id ? [{ id: c.ad_account_id, name: c.ad_account_name }] : [])).map((a: any) => <option key={a.id} value={a.id}>{a.name} ({a.id.replace("act_", "")}){a.business ? ` · ${a.business.name}` : ""}</option>)}
          </Select>
          {accounts.error && <p className="mt-1 text-xs text-red-600">{accounts.error}</p>}
        </div>
        <div>
          <Label htmlFor="clients-facebook-page">Facebook Page</Label>
          <Select id="clients-facebook-page" value={c.page_id || ""} onChange={(e) => { const p = pages.data?.data.find((x) => x.id === e.target.value); setC({ ...c, page_id: e.target.value, page_name: p?.name, ig_user_id: p?.instagram_business_account?.id || c.ig_user_id || "", ig_username: p?.instagram_business_account?.username || c.ig_username || "" }); }}>
            <option value="">Choose…</option>
            {(pages.data?.data || (c.page_id ? [{ id: c.page_id, name: c.page_name }] : [])).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="clients-instagram-account" hint={igs.loading ? "loading…" : undefined}>Instagram account</Label>
          <Select id="clients-instagram-account" value={c.ig_user_id || ""} disabled={!c.page_id} onChange={(e) => { const a = igs.data?.data.find((x) => x.id === e.target.value); setC({ ...c, ig_user_id: e.target.value, ig_username: a?.username || "" }); }}>
            <option value="">{c.page_id ? "None: use the Facebook Page on Instagram" : "Choose a Page first"}</option>
            {(igs.data?.data || (c.ig_user_id ? [{ id: c.ig_user_id, username: c.ig_username, source: "" }] : [])).map((a: any) => <option key={a.id} value={a.id}>@{a.username}{a.source ? ` · ${a.source}` : ""}</option>)}
          </Select>
          {c.page_id && (
            <div className="mt-1.5 flex items-center gap-3 text-xs">
              <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => igs.reload()}>Refresh list</button>
              <details className="text-slate-500">
                <summary className="cursor-pointer select-none hover:text-slate-800">Connect an account that isn't listed</summary>
                <div className="mt-2 space-y-2">
                  <div className="flex gap-2">
                    <Input aria-label="Instagram account ID" placeholder="Instagram account ID, e.g. 17841400000000000" value={igPaste} onChange={(e) => setIgPaste(e.target.value.replace(/\D/g, ""))} />
                    <Button size="sm" disabled={!igPaste} loading={igs.loading && !!igPaste} onClick={() => { if (igPaste === igLookup) igs.reload(); else setIgLookup(igPaste); }}>Connect</Button>
                  </div>
                  <p>Find the ID in Business Settings → Accounts → Instagram accounts (the number under the name). Tip: there, use <b>Connect assets → Ad accounts</b> to link the Instagram account to this ad account; it then shows up in this list on its own.</p>
                  {!!igs.data?.notes?.length && <p className="rounded-lg bg-slate-50 p-2 font-mono text-xs text-slate-500">Meta said: {igs.data.notes.join(" | ")}</p>}
                </div>
              </details>
            </div>
          )}
        </div>
        <div>
          <Label htmlFor="client-folder">Google Drive folder</Label>
          <div className="flex gap-2"><Input id="client-folder" readOnly value={c.drive_folder_name || ""} placeholder="Where this client's creatives live" /><Button aria-label="Choose Drive folder" onClick={() => setFolderOpen(true)}><Folder className="h-4 w-4" /></Button></div>
        </div>
        <div>
          <Label htmlFor="clients-results-to-report-on">Results to report on</Label>
          <Select id="clients-results-to-report-on" value={d.resultAction || "purchase"} onChange={(e) => setD({ resultAction: e.target.value })}>{RESULT_ACTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        </div>
        <div className="md:col-span-2 mt-2 border-t border-slate-100 pt-4"><p className="text-sm font-semibold">Launch defaults</p><p className="text-xs text-slate-500">Pre-filled every time you launch for this client.</p></div>
        <div className="md:col-span-2"><Label htmlFor="clients-naming-template" hint="{client} {filename} {type} {ratio} {date} {adset} {campaign} {n} {batch}">Naming template</Label><Input id="clients-naming-template" className="font-mono text-xs" value={d.naming || ""} onChange={(e) => setD({ naming: e.target.value })} placeholder="{client}_{filename}_{type}_{ratio}_{date}" /></div>
        <div><Label htmlFor="clients-website-link">Website link</Label><Input id="clients-website-link" value={d.link || ""} onChange={(e) => setD({ link: e.target.value })} placeholder="https://" /></div>
        <div><Label htmlFor="clients-call-to-action">Call to action</Label><Select id="clients-call-to-action" value={d.cta || "SHOP_NOW"} onChange={(e) => setD({ cta: e.target.value })}>{CTAS.map((x) => <option key={x} value={x}>{x.replace(/_/g, " ")}</option>)}</Select></div>
        <div className="md:col-span-2"><Label htmlFor="clients-url-parameters-utm">URL parameters (UTM)</Label><Input id="clients-url-parameters-utm" value={d.utm ?? ""} onChange={(e) => setD({ utm: e.target.value })} placeholder="utm_source=facebook&utm_medium=paid_social&utm_campaign={adset}&utm_content={filename}" /></div>
        <div><Label htmlFor="clients-display-link">Display link</Label><Input id="clients-display-link" value={d.displayLink || ""} onChange={(e) => setD({ displayLink: e.target.value })} /></div>
        <div className="flex flex-col justify-end gap-2">
          <Toggle checked={d.status === "ACTIVE"} onChange={(v) => setD({ status: v ? "ACTIVE" : "PAUSED" })} label="Launch ads as Active (otherwise Paused)" />
          <Toggle checked={d.autoGroup ?? true} onChange={(v) => setD({ autoGroup: v })} label="Group placements by file name" />
          <Toggle checked={d.multiAdvertiser ?? false} onChange={(v) => setD({ multiAdvertiser: v })} label="Allow multi-advertiser ads" />
        </div>
        <div className="md:col-span-2 rounded-lg border border-slate-200 p-3">
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Advantage+ creative enhancements (default)</p><Toggle checked={d.sendEnhancements ?? true} onChange={(v) => setD({ sendEnhancements: v })} label={<span className="text-xs">Send to Meta</span>} /></div>
          <div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3">
            {ENHANCEMENTS.map((e) => <Toggle key={e.key} checked={!!d.enhancements?.[e.key]} onChange={(v) => setD({ enhancements: { ...(d.enhancements || {}), [e.key]: v } })} label={<span className="text-xs">{e.label}</span>} />)}
          </div>
          <p className="mt-2 text-xs text-slate-500">Off = Meta is not allowed to change your creative. Most media buyers keep everything off for clean creative tests.</p>
        </div>
      </div>
      <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
      <FolderPicker open={folderOpen} onClose={() => setFolderOpen(false)} onPick={(f) => setC({ ...c, drive_folder_id: f.id, drive_folder_name: f.name })} />
    </Modal>
  );
}
