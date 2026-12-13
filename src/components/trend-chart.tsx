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
  const [point, setHover] = useState<number | null>(null);
  const W = 600, H = height, padL = axes ? 52 : 2, padR = 4, padT = 6, padB = axes ? 20 : 4;
  const n = values.length;
  const hover = point !== null && point < n ? point : null;
  if (!n) return <p className="text-sm text-slate-500">No trend data available.</p>;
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
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={e => { if (e.pointerType === "mouse") setHover(null); }}
        tabIndex={0} role="slider" aria-label={label || "Daily trend"} aria-valuemin={1} aria-valuemax={n} aria-valuenow={(hover ?? 0) + 1}
        aria-valuetext={`${fmtDay(dates[hover ?? 0])}: ${format(values[hover ?? 0])}`}
        onFocus={() => setHover(i => i ?? 0)} onBlur={() => setHover(null)}
        onKeyDown={e => {
          if (e.key === "Escape") return setHover(null);
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
          e.preventDefault();
          setHover(i => e.key === "Home" ? 0 : e.key === "End" ? n - 1 : Math.min(n - 1, Math.max(0, (i ?? 0) + (e.key === "ArrowRight" ? 1 : -1))));
        }}>
        {axes && [0, 0.5, 1].map((t) => {
          const v = min + (max - min) * t;
          return <g key={t}><line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="var(--color-slate-200)" strokeWidth={1} vectorEffect="non-scaling-stroke" /></g>;
        })}
        {prev && <path d={path(prev)} fill="none" stroke="var(--color-slate-400)" strokeWidth={1.5} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
        <path d={path(values)} fill="none" stroke="var(--color-brand-600)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="var(--color-slate-400)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {axes && (
        <>
          {[0, 0.5, 1].map((t) => (
            <span key={t} className="pointer-events-none absolute left-0 -translate-y-1/2 text-xs tabular-nums text-slate-400" style={{ top: y(min + (max - min) * t) }}>{format(min + (max - min) * t)}</span>
          ))}
          <div className="pointer-events-none mt-0.5 flex justify-between pl-[52px] text-xs text-slate-400"><span>{fmtDay(dates[0])}</span><span>{fmtDay(dates[n - 1])}</span></div>
        </>
      )}
      {hover !== null && (
        <>
          <span className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600 ring-2 ring-white" style={{ left: `${(x(hover) / W) * 100}%`, top: y(values[hover] || 0) }} />
          <div className="pointer-events-none absolute z-10 max-w-full rounded-lg bg-solid px-2 py-1 text-xs text-white shadow-lg"
            style={{ left: `${Math.min(65, Math.max(35, (x(hover) / W) * 100))}%`, top: -6, translate: "-50% -100%" }}>
            <span className="text-white/85">{fmtDay(dates[hover])}</span> <b className="tabular-nums">{format(values[hover] || 0)}</b>
            {prev && prev[hover] !== undefined && <span className="text-white/85"> · before {format(prev[hover] || 0)}</span>}
          </div>
        </>
      )}
    </div>
  );
}
