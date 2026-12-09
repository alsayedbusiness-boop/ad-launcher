"use client";
import { useState } from "react";
import { ArrowRight, Layers, Lock, Zap } from "lucide-react";
import { api, Button, ErrorBox, Input } from "@/components/ui";
import { Logo } from "@/components/shell";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_400px_at_10%_10%,rgb(109_94_252/0.45),transparent_70%),radial-gradient(500px_400px_at_90%_90%,rgb(56_189_248/0.25),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:48px_48px]" />
        <div className="relative"><Logo /></div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-[-0.03em]">From Drive folder to live ads in minutes.</h1>
          <p className="mt-4 text-slate-400">Bulk launch creatives straight from Google Drive into Meta, with your naming, copy and settings applied to every ad.</p>
          <div className="mt-8 space-y-3 text-sm text-slate-300">
            <p className="flex items-center gap-3"><Zap className="h-4 w-4 text-brand-400" /> No downloading, no re-uploading</p>
            <p className="flex items-center gap-3"><Layers className="h-4 w-4 text-brand-400" /> 9:16, 4:5 and 1:1 grouped automatically</p>
            <p className="flex items-center gap-3"><Lock className="h-4 w-4 text-brand-400" /> Private workspace, only you can sign in</p>
          </div>
        </div>
        <p className="relative text-xs text-slate-500">Private tool · not affiliated with Meta or Google</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <form
          className="w-full max-w-sm animate-pop"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true); setErr("");
            try { await api("/api/auth/login", { method: "POST", body: { password: pw } }); location.href = "/"; }
            catch (e: any) { setErr(e.message); setBusy(false); }
          }}
        >
          <div className="mb-10 lg:hidden"><Logo dark /></div>
          <h2 className="text-2xl font-semibold tracking-tight">Welcome back</h2>
          <p className="mb-7 mt-1.5 text-sm text-slate-500">Enter your password to open your workspace.</p>
          <Input type="password" autoFocus placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-11" />
          <div className="mt-3"><ErrorBox>{err}</ErrorBox></div>
          <Button variant="primary" className="mt-4 h-11 w-full" loading={busy} type="submit">Sign in <ArrowRight className="h-4 w-4" /></Button>
        </form>
      </div>
    </div>
  );
}
