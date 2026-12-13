"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { api, Button, ErrorBox, Input, Label } from "@/components/ui";
import { Logo, ThemeSwitch } from "@/components/shell";

export default function Login() {
  const [pw, setPw] = useState("");
  const [visible, setVisible] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(28rem,45%)_1fr]">
      <div className="flex flex-col px-6 py-6 sm:px-12 sm:py-9">
        <header className="flex items-center justify-between"><Logo /><ThemeSwitch compact /></header>
        <div className="grid flex-1 place-items-center py-16">
          <form className="w-full max-w-[23rem]" onSubmit={async e => {
            e.preventDefault();
            setBusy(true);
            setErr("");
            try { await api("/api/auth/login", { method: "POST", body: { password: pw } }); location.href = "/"; }
            catch (e) { setErr(e instanceof Error ? e.message : "Could not sign in. Try again."); setBusy(false); }
          }}>
            <h1 className="text-[2rem] font-semibold tracking-[-0.04em]">Sign in</h1>
            <p className="mb-8 mt-1 text-[0.9375rem] text-slate-500">Enter your password to open your workspace.</p>
            <Label htmlFor="password">Workspace password</Label>
            <div className="relative mb-5">
              <Input type={visible ? "text" : "password"} required id="password" autoComplete="current-password"
                value={pw} aria-invalid={!!err} onChange={e => setPw(e.target.value)} className="h-12 pr-12" />
              <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-500 hover:text-ink"
                onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <ErrorBox>{err}</ErrorBox>
            <Button variant="primary" className="min-h-12 w-full" loading={busy} type="submit">
              {busy ? "Signing in…" : <>Sign in <ArrowRight size={17} /></>}
            </Button>
          </form>
        </div>
        <footer className="flex items-center justify-between gap-4 text-xs text-slate-500">
          <span>Private workspace</span>
          <Link className="py-3 hover:underline" href="/privacy">Privacy policy</Link>
        </footer>
      </div>
      <div aria-hidden="true" className="hidden items-center justify-center bg-[#e6edfa] px-[8%] dark:bg-[#101722] lg:flex">
        <div className="w-full max-w-3xl">
          <FormatArt />
          <div className="mt-4 grid grid-cols-[160fr_180fr_200fr] gap-[3.55%] text-center font-mono text-xs font-medium text-slate-600">
            <span>9:16</span><span>4:5</span><span>1:1</span>
          </div>
        </div>
      </div>
    </main>
  );
}

// Three placement formats crop a single continuous illustration.
function FormatArt() {
  return (
    <svg viewBox="0 0 580 286" className="w-full dark:brightness-75" fill="none">
      <defs>
        <clipPath id="formats">
          <rect y="1" width="160" height="284" rx="5" />
          <rect x="180" y="60" width="180" height="225" rx="5" />
          <rect x="380" y="85" width="200" height="200" rx="5" />
        </clipPath>
        <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch" /></filter>
      </defs>
      <g clipPath="url(#formats)">
        <path fill="#fff2d6" d="M0 0h580v286H0z" />
        <circle cx="285" cy="147" r="52" fill="#fc6c3e" />
        <path fill="#a2c2ee" d="M0 102 65 126 116 118 201 152 249 162 300 180 370 154 394 157 483 118 520 126 580 98V230H0Z" />
        <path fill="#628fe1" d="m0 113 115 30 88 38 93 7 110-26 46-18 25 4 41-16 62 1v70H0Z"/>
        <path fill="#376bcc" d="M0 176h580v110H0z"/>
        <path fill="#244faa" d="M580 115 486 158 467 159 407 182 580 181Z"/>
        <path fill="#95cafd" d="M225 182h123l-24 2h-56l-29 2zm-15 9h98l-15 2h-60zm78 5h111l-23 2h-65zm-65 6h56l-26 2zm76 8h46l-17 2zm34 14h72l-28 2zm-163-4h97l-36 2zm83 24h66l-31 2z"/>
        <path fill="#153d92" d="M0 86 31 88 86 144 108 148 126 177 155 183 197 197H0Z"/>
        <path fill="#0c255b" d="M0 152 27 161 56 194 83 198 127 218 157 225 173 249 227 266 245 286H0ZM580 191 533 194 507 218 460 226 433 251 395 267 363 286H580Z"/>
        <path fill="#fff8de" d="M305 218 338 154V218ZM342 178 357 218H342ZM424 199l11-23v23zm14-13 6 13h-6z"/>
        <path fill="#102957" d="m300 221 66 1-13 6h-46zm120-20h28l-5 3h-18z"/>
        <path stroke="#102957" strokeWidth="2" d="M55 60q9 0 14 7 3-10 13-14m5 31q7-2 12 3 2-7 11-9m94 22q6 0 9 4 2-6 8-7" />
        <path fill="#061a42" d="m0 208 33-4 7-43 5 54 38 17 10-56 7 66 14 5 5-30 6 39 61 30H0ZM580 225l-31 2-9-56-5 65-19 6-5-32-7 43-81 33h157Z"/>
        <path d="M0 0h580v286H0z" filter="url(#paper)" opacity=".21" style={{ mixBlendMode: "multiply" }} />
      </g>
    </svg>
  );
}
