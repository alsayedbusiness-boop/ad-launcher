"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, HardDrive } from "lucide-react";
import { api, Button, Card, fmtDate, Input, PageHeader, Spinner, useApi, useToast } from "@/components/ui";

export function SettingsView() {
  const { data: s, loading, reload } = useApi<any>("/api/status");
  const p = useSearchParams();
  const toast = useToast();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (p.get("meta_connected")) toast("Meta connected");
    if (p.get("google_connected")) toast("Google Drive connected");
    if (p.get("meta_error")) toast(`Meta: ${p.get("meta_error")}`, "err");
    if (p.get("google_error")) toast(`Google: ${p.get("google_error")}`, "err");
  }, [p, toast]);
  if (loading || !s) return <Spinner />;
  const Status = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
    <p className={`flex items-center gap-2 text-sm ${ok ? "text-emerald-700" : "text-slate-500"}`}>{ok ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}{children}</p>
  );
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Settings" subtitle="Connections and system status" />
      <Card title={<span className="flex items-center gap-2"><svg viewBox="0 0 24 24" className="h-4 w-4 fill-[#0866ff]"><path d="M12 2C6.5 2 2 6.5 2 12c0 5 3.7 9.1 8.4 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7C18.3 21.1 22 17 22 12c0-5.5-4.5-10-10-10z" /></svg> Meta</span>}>
        <Status ok={s.meta.connected}>{s.meta.connected ? `Connected as ${s.meta.name}${s.meta.kind === "system_user" ? " (system user, never expires)" : s.meta.expires_at ? ` · expires ${fmtDate(s.meta.expires_at)}` : ""}` : "Not connected"}</Status>
        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold">Option A · Log in with Facebook</p>
            <p className="mb-2 text-xs text-slate-500">Uses your Meta app. The token lasts about 60 days, then you click this again.</p>
            <a href="/api/meta/connect"><Button disabled={!s.config.metaApp}>{s.meta.connected ? "Reconnect" : "Connect"} with Facebook</Button></a>
            {!s.config.metaApp && <p className="mt-1 text-xs text-amber-700">Add META_APP_ID and META_APP_SECRET first (see SETUP.md).</p>}
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Option B · System user token (recommended)</p>
            <p className="mb-2 text-xs text-slate-500">Business Settings → Users → System users → Generate token (with ads_management, ads_read, business_management, pages_read_engagement, pages_show_list). It never expires and sees every client account shared into your Business Manager.</p>
            <div className="flex gap-2"><Input type="password" placeholder="Paste token" value={token} onChange={(e) => setToken(e.target.value)} /><Button variant="primary" loading={busy} disabled={!token} onClick={async () => {
              setBusy(true);
              try { const r = await api("/api/meta/token", { method: "POST", body: { token } }); toast(`Connected as ${r.name}`); setToken(""); reload(); } catch (e: any) { toast(e.message, "err"); } finally { setBusy(false); }
            }}>Save</Button></div>
          </div>
          {s.meta.connected && !s.demo && <Button variant="danger" size="sm" onClick={async () => { await api("/api/meta/token", { method: "DELETE" }); reload(); }}>Disconnect Meta</Button>}
        </div>
      </Card>
      <Card title={<span className="flex items-center gap-2"><HardDrive className="h-4 w-4 text-emerald-600" /> Google Drive</span>}>
        <Status ok={s.google.connected}>{s.google.connected ? `Connected as ${s.google.email}` : "Not connected"}</Status>
        <p className="my-3 text-xs text-slate-500">Read-only access. Files are streamed from Drive straight to Meta and never stored by this app.</p>
        <div className="flex gap-2">
          <a href="/api/google/connect"><Button variant={s.google.connected ? "secondary" : "primary"} disabled={!s.config.google}>{s.google.connected ? "Reconnect" : "Connect"} Google Drive</Button></a>
          {s.google.connected && !s.demo && <Button variant="danger" onClick={async () => { await api("/api/google/callback", { method: "DELETE" }); reload(); }}>Disconnect</Button>}
        </div>
        {!s.config.google && !s.demo && <p className="mt-1 text-xs text-amber-700">Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first (see SETUP.md).</p>}
      </Card>
      <Card title="System">
        <div className="space-y-1.5">
          <Status ok={s.config.cron}>{s.config.cron ? "Scheduler secret set. Scheduled launches, go-live times and automation rules run every 5 minutes once the Supabase cron job is created." : "Scheduler not set up (CRON_SECRET missing). Scheduling and automations will not run on their own."}</Status>
          <p className="text-sm text-slate-500">Meta API version: <b>{s.config.apiVersion}</b> · App URL: <b>{s.config.appUrl}</b></p>
        </div>
      </Card>
    </div>
  );
}
