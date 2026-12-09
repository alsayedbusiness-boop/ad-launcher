"use client";
import { use, useState } from "react";
import { FeedMock, StoryMock, pickFile } from "@/components/ad-mockup";
import { cx, Spinner, useApi } from "@/components/ui";

export default function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { data, error, loading } = useApi<any>(`/api/share/${token}`, [token]);
  const [place, setPlace] = useState<"feed" | "story">("feed");
  const thumb = (id: string) => `/api/share/${token}/thumb/${id}`;
  if (loading) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  if (error || !data) return <div className="flex min-h-screen items-center justify-center text-slate-600">{error || "Not found"}</div>;
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Ad preview for approval</p>
      <h1 className="mt-1 text-2xl font-bold">{data.client} · {data.name}</h1>
      <p className="mt-1 text-sm text-slate-500">{data.ads.length} ad(s){data.adsets.length ? ` · ad sets: ${data.adsets.join(", ")}` : ""}</p>
      <div className="my-6 inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
        {(["feed", "story"] as const).map((p) => <button key={p} onClick={() => setPlace(p)} className={cx("rounded-md px-4 py-1.5", place === p ? "bg-slate-900 text-white" : "text-slate-600")}>{p === "feed" ? "Feed" : "Stories & Reels"}</button>)}
      </div>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {data.ads.map((a: any) => {
          const props = { page: data.page, body: a.copy.bodies[0] || "", title: a.copy.titles[0], desc: a.copy.descriptions[0], cta: a.copy.cta, link: a.copy.link, thumb, file: pickFile(a.files, place) };
          return (
            <div key={a.key} className="flex flex-col items-center gap-2">
              {place === "feed" ? <FeedMock {...props} /> : <StoryMock {...props} />}
              <p className="max-w-[320px] break-all text-center font-mono text-[11px] text-slate-400">{a.name}</p>
              {(a.copy.bodies.length > 1 || a.copy.titles.length > 1) && <p className="text-xs text-slate-500">+ {a.copy.bodies.length - 1} more text and {Math.max(0, a.copy.titles.length - 1)} more headline variations</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
