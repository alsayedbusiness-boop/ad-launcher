"use client";
import { Globe, Heart, MessageCircle, MoreHorizontal, Send, ThumbsUp, Video } from "lucide-react";
import { cx } from "./ui";

const CTA_LABEL = (c: string) => c.replace(/_/g, " ").toLowerCase().replace(/^\w/, (m) => m.toUpperCase());
type File = { id: string; ratio: string; video?: boolean };

const FEED_ASPECT: Record<string, string> = { "4x5": "aspect-[4/5]", "1x1": "aspect-square", "16x9": "aspect-video", "9x16": "aspect-[4/5]" };

export function pickFile(files: File[], place: "feed" | "story") {
  const by = (r: string) => files.find((f) => f.ratio === r);
  return place === "story" ? by("9x16") || by("4x5") || files[0] : by("4x5") || by("1x1") || by("16x9") || files[0];
}

export function FeedMock({ page, body, title, desc, cta, link, file, thumb }: { page: string; body: string; title?: string; desc?: string; cta: string; link: string; file?: File; thumb: (id: string) => string }) {
  let domain = "";
  try { domain = new URL(link).hostname.replace(/^www\./, "").toUpperCase(); } catch {}
  return (
    <div className="w-[320px] overflow-hidden rounded-xl border border-slate-200 bg-white text-[13px] shadow-sm">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-brand-500 to-violet-500" />
        <div className="flex-1"><p className="font-semibold leading-tight">{page || "Your Page"}</p><p className="flex items-center gap-1 text-[11px] text-slate-500">Sponsored · <Globe className="h-3 w-3" /></p></div>
        <MoreHorizontal className="h-4 w-4 text-slate-400" />
      </div>
      <p className="whitespace-pre-line px-3 pb-2 leading-snug">{body || <span className="text-slate-400">Primary text…</span>}</p>
      <div className="relative bg-slate-100">
        {file ? (
          // Feed shows 4:5 at most: taller files (9:16) are cropped to 4:5.
          <div className={cx("relative w-full overflow-hidden", FEED_ASPECT[file.ratio] || "aspect-square")}>
            <img src={thumb(file.id)} alt="" className="h-full w-full object-cover" />
            {file.ratio === "9x16" && <span className="absolute inset-x-0 bottom-0 bg-amber-500/90 px-2 py-1 text-center text-[11px] font-semibold text-white">9:16 cropped to 4:5 in feed</span>}
          </div>
        ) : <div className="aspect-square" />}
        {file?.video && <Video className="absolute left-2 top-2 h-5 w-5 text-white drop-shadow" />}
      </div>
      <div className="flex items-center gap-2 bg-slate-50 px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] text-slate-500">{domain || "WEBSITE.COM"}</p>
          <p className="truncate font-semibold">{title || <span className="text-slate-400">Headline</span>}</p>
          {desc && <p className="truncate text-[12px] text-slate-500">{desc}</p>}
        </div>
        {cta !== "NO_BUTTON" && <span className="shrink-0 rounded-md bg-slate-200 px-3 py-1.5 text-[12px] font-semibold">{CTA_LABEL(cta)}</span>}
      </div>
      <div className="flex justify-around border-t border-slate-100 py-2 text-[12px] text-slate-500">
        <span className="flex items-center gap-1"><ThumbsUp className="h-3.5 w-3.5" /> Like</span>
        <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> Comment</span>
        <span className="flex items-center gap-1"><Send className="h-3.5 w-3.5" /> Share</span>
      </div>
    </div>
  );
}

export function StoryMock({ page, body, cta, file, thumb }: { page: string; body: string; cta: string; file?: File; thumb: (id: string) => string }) {
  return (
    <div className="relative h-[480px] w-[270px] overflow-hidden rounded-2xl bg-slate-900 text-white shadow-sm">
      {file && (file.ratio === "9x16" ? (
        <img src={thumb(file.id)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        // Not 9:16: Meta fits it in the middle with a blurred fill above and below.
        <>
          <img src={thumb(file.id)} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
          <img src={thumb(file.id)} alt="" className={cx("absolute inset-x-0 top-1/2 w-full -translate-y-1/2 object-cover", FEED_ASPECT[file.ratio] || "aspect-square")} />
          <span className="absolute inset-x-3 top-16 rounded-md bg-amber-500/90 px-2 py-1 text-center text-[11px] font-semibold text-white">No 9:16 version: shown with bars</span>
        </>
      ))}
      <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-3">
        <div className="mb-2 h-0.5 rounded bg-white/50" />
        <div className="flex items-center gap-2"><div className="h-7 w-7 rounded-full bg-gradient-to-br from-brand-500 to-violet-500" /><div><p className="text-[12px] font-semibold">{page || "Your Page"}</p><p className="text-[10px] opacity-80">Sponsored</p></div></div>
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12">
        <p className="mb-3 line-clamp-2 text-[12px]">{body}</p>
        {cta !== "NO_BUTTON" && <div className="mx-auto w-fit rounded-full bg-white px-4 py-1.5 text-[12px] font-semibold text-slate-900">{CTA_LABEL(cta)}</div>}
        <div className="mt-2 flex justify-end"><Heart className="h-4 w-4 opacity-80" /></div>
      </div>
    </div>
  );
}
