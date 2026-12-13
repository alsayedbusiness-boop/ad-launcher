"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, HardDrive } from "lucide-react";
import { api, Button, Card, ErrorBox, fmtDate, Input, Label, PageHeader, Spinner, useApi, useToast } from "@/components/ui";

export function SettingsView() {
  const { data: s, loading, error, reload } = useApi<any>("/api/status");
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
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (loading || !s) return <Spinner />;
  const Status = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
    <p className={`flex items-start gap-2 text-sm [&>svg]:mt-0.5 [&>svg]:shrink-0 ${ok ? "text-emerald-700" : "text-slate-500"}`}>{ok ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}{children}</p>
  );
  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader title="Settings" subtitle="Manage access to Meta and Google Drive" />
      <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Card title="Meta">
          <Status ok={s.meta.connected}>{s.meta.connected ? `Connected as ${s.meta.name}${s.meta.kind === "system_user" ? " (system user)" : s.meta.expires_at ? ` · expires ${fmtDate(s.meta.expires_at)}` : ""}` : "Not connected"}</Status>
          <div className="mt-5 space-y-5 border-t border-slate-200 pt-5">
            <div>
              <p className="mb-2 text-sm font-semibold">Facebook login</p>
              <p className="mb-2 text-sm text-slate-500">Use your Meta app. Reconnect when the access token expires.</p>
              <Button disabled={!s.config.metaApp} onClick={() => location.assign("/api/meta/connect")}>{s.meta.connected ? "Reconnect" : "Connect"} with Facebook</Button>
              {!s.config.metaApp && <p className="mt-1 text-sm text-amber-700">Add META_APP_ID and META_APP_SECRET first (see SETUP.md).</p>}
            </div>
            <div>
              <Label htmlFor="meta-token">System user token</Label>
              <p className="mb-2 text-sm text-slate-500">Business Settings → Users → System users → Generate token (with ads_management, ads_read, business_management, pages_read_engagement, pages_show_list). Use a token with access to the relevant ad accounts.</p>
              <div className="flex gap-2"><Input id="meta-token" type="password" autoComplete="off" placeholder="Paste token" value={token} onChange={(e) => setToken(e.target.value)} /><Button variant="primary" loading={busy} disabled={!token} onClick={async () => {
                setBusy(true);
                try { const r = await api("/api/meta/token", { method: "POST", body: { token } }); toast(`Connected as ${r.name}`); setToken(""); reload(); } catch (e: any) { toast(e.message, "err"); } finally { setBusy(false); }
              }}>Save</Button></div>
            </div>
            {s.meta.connected && !s.demo && <Button variant="danger" size="sm" onClick={async () => { if (!confirm("Disconnect Meta from this workspace?")) return; await api("/api/meta/token", { method: "DELETE" }); reload(); }}>Disconnect Meta</Button>}
          </div>
        </Card>
        <div className="space-y-5">
          <Card title="Google Drive" icon={<HardDrive size={17} />}>
            <Status ok={s.google.connected}>{s.google.connected ? `Connected as ${s.google.email}` : "Not connected"}</Status>
            <p className="my-3 text-sm text-slate-500">Read-only access. Files are streamed from Drive straight to Meta and never stored by this app.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => location.assign("/api/google/connect")} variant={s.google.connected ? "secondary" : "primary"} disabled={!s.config.google}>{s.google.connected ? "Reconnect" : "Connect"} Google Drive</Button>
              {s.google.connected && !s.demo && <Button variant="danger" onClick={async () => { if (!confirm("Disconnect Google Drive from this workspace?")) return; await api("/api/google/callback", { method: "DELETE" }); reload(); }}>Disconnect</Button>}
            </div>
            {!s.config.google && !s.demo && <p className="mt-1 text-sm text-amber-700">Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first (see SETUP.md).</p>}
          </Card>
          <Card title="System">
            <div className="space-y-1.5">
              <Status ok={s.config.cron}>{s.config.cron ? "Scheduler secret set. Scheduled launches, go-live times and automation rules run every 5 minutes once the Supabase cron job is created." : "Scheduler not set up (CRON_SECRET missing). Scheduling and automations will not run on their own."}</Status>
              <p className="text-sm text-slate-500">Meta API version: <b>{s.config.apiVersion}</b> · App URL: <b>{s.config.appUrl}</b></p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
