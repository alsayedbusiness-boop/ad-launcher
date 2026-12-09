"use client";
import { useState } from "react";
import { Rocket } from "lucide-react";
import { api, Button, ErrorBox, Input } from "@/components/ui";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setErr("");
          try { await api("/api/auth/login", { method: "POST", body: { password: pw } }); location.href = "/"; }
          catch (e: any) { setErr(e.message); setBusy(false); }
        }}
      >
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"><Rocket className="h-5 w-5" /></div>
          <span className="text-lg font-bold">Ad Launcher</span>
        </div>
        <p className="mb-4 text-sm text-slate-500">Private workspace. Enter your password to continue.</p>
        <Input type="password" autoFocus placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
        <Button variant="primary" className="mt-4 w-full" loading={busy} type="submit">Sign in</Button>
      </form>
    </div>
  );
}
