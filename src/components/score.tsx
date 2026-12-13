"use client";
import { AlertTriangle, CheckCircle2, CircleHelp, Wrench, XCircle } from "lucide-react";
import { cx } from "./ui";

export type ScoreResult = {
  score: number; verdict: "likely winner" | "uncertain" | "likely loser"; summary: string;
  matchesWinners: string[]; matchesLosers: string[]; missing: string[]; fixes: string[];
};

const TONE = {
  "likely winner": { ring: "text-emerald-600", bg: "bg-emerald-50 text-emerald-800 ring-emerald-200", Icon: CheckCircle2 },
  uncertain: { ring: "text-amber-700", bg: "bg-amber-50 text-amber-800 ring-amber-200", Icon: CircleHelp },
  "likely loser": { ring: "text-red-500", bg: "bg-red-50 text-red-800 ring-red-200", Icon: XCircle },
} as const;

// Small round score: number + verdict word + icon, so it never relies on color alone.
export function ScorePill({ s, onClick }: { s: ScoreResult; onClick?: () => void }) {
  const t = TONE[s.verdict] || TONE.uncertain;
  return (
    <button type="button" onClick={onClick} className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1", t.bg)} title="Pre-launch score">
      <t.Icon className="h-3 w-3" /> {s.score} · {s.verdict}
    </button>
  );
}

export function ScoreView({ s }: { s: ScoreResult }) {
  const t = TONE[s.verdict] || TONE.uncertain;
  const R = 34, C = 2 * Math.PI * R;
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-4">
        <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`Score ${s.score} of 100`}>
          <circle cx="42" cy="42" r={R} fill="none" stroke="var(--color-slate-200)" strokeWidth="8" />
          <circle cx="42" cy="42" r={R} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" className={t.ring}
            strokeDasharray={`${(C * s.score) / 100} ${C}`} transform="rotate(-90 42 42)" />
          <text x="42" y="48" textAnchor="middle" className="fill-slate-900 text-[20px] font-bold">{s.score}</text>
        </svg>
        <div>
          <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1", t.bg)}><t.Icon className="h-3.5 w-3.5" /> {s.verdict}</span>
          <p className="mt-2 text-slate-700">{s.summary}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <List title="Like the winners" icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />} items={s.matchesWinners} />
        <List title="Like the losers" icon={<XCircle className="h-4 w-4 text-red-500" />} items={s.matchesLosers} />
        <List title="Missing" icon={<AlertTriangle className="h-4 w-4 text-amber-500" />} items={s.missing} />
        <List title="Fix before launch" icon={<Wrench className="h-4 w-4 text-brand-600" />} items={s.fixes} />
      </div>
    </div>
  );
}

export function List({ title, icon, items }: { title: string; icon?: React.ReactNode; items: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{icon}{title}</p>
      <ul className="list-disc space-y-1 pl-5 text-slate-700">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}
