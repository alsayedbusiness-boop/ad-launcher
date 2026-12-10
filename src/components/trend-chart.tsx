"use client";
import { useRef, useState } from "react";

// A single-measure line over days, optionally with the previous period as a dashed gray line.
// Hover shows a crosshair and the day's value(s). One y-scale only.
export function TrendChart({
  values, prev, dates, format, height = 56, axes = false, label,
}: {
  values: number[]; prev?: number[]; dates: string[]; format: (v: number) => string;
  height?: number; axes?: boolean; label?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 600, H = height, padL = axes ? 52 : 2, padR = 4, padT = 6, padB = axes ? 20 : 4;
  const n = values.length;
  if (!n) return <div style={{ height }} />;
  const all = [...values, ...(prev || [])].filter((v) => Number.isFinite(v));
  const max = Math.max(...all, 0) || 1;
  const min = Math.min(...all, 0);
  const x = (i: number) => padL + (n === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1));
  const y = (v: number) => padT + (1 - (v - min) / (max - min || 1)) * (H - padT - padB);
  const path = (arr: number[]) => arr.slice(0, n).map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v || 0).toFixed(1)}`).join("");
  const onMove = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - padL) / (W - padL - padR)) * (n - 1)))));
  };
  const fmtDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block w-full cursor-crosshair" style={{ height: H }}
        onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label={label}>
        {axes && [0, 0.5, 1].map((t) => {
          const v = min + (max - min) * t;
          return <g key={t}><line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth={1} vectorEffect="non-scaling-stroke" /></g>;
        })}
        {prev && <path d={path(prev)} fill="none" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
        <path d={path(values)} fill="none" stroke="#5b46f0" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="#94a3b8" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {axes && (
        <>
          {[0, 0.5, 1].map((t) => (
            <span key={t} className="pointer-events-none absolute left-0 -translate-y-1/2 text-[10px] tabular-nums text-slate-400" style={{ top: y(min + (max - min) * t) }}>{format(min + (max - min) * t)}</span>
          ))}
          <div className="pointer-events-none mt-0.5 flex justify-between pl-[52px] text-[10px] text-slate-400"><span>{fmtDay(dates[0])}</span><span>{fmtDay(dates[n - 1])}</span></div>
        </>
      )}
      {hover !== null && (
        <>
          <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600 ring-2 ring-white" style={{ left: `${(x(hover) / W) * 100}%`, top: y(values[hover] || 0) }} />
          <div className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-[11px] text-white shadow-lg"
            style={{ left: `${Math.min(85, Math.max(15, (x(hover) / W) * 100))}%`, top: -6, transform: "translate(-50%,-100%)" }}>
            <span className="text-slate-300">{fmtDay(dates[hover])}</span> <b className="tabular-nums">{format(values[hover] || 0)}</b>
            {prev && prev[hover] !== undefined && <span className="text-slate-400"> · before {format(prev[hover] || 0)}</span>}
          </div>
        </>
      )}
    </div>
  );
}
