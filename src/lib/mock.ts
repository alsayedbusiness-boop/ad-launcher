// Simulated Meta + Google Drive responses for DEMO_MODE (local testing without real accounts).
import type { DriveFile } from "./drive";

let n = 1000;
const id = () => String(120200000000000 + n++);

const accounts = [
  { id: "act_1111", name: "Acme Skincare", account_status: 1, currency: "EUR", business: { id: "b1", name: "My Agency" } },
  { id: "act_2222", name: "Northwind Coffee", account_status: 1, currency: "USD", business: { id: "b1", name: "My Agency" } },
];
const pages = [
  { id: "p1", name: "Acme Skincare", instagram_business_account: { id: "ig1", username: "acme.skin" } },
  { id: "p2", name: "Northwind Coffee", instagram_business_account: { id: "ig2", username: "northwind" } },
];
const campaigns = [
  { id: "c1", name: "PROSPECTING_ABO_Creative-Testing", status: "ACTIVE", effective_status: "ACTIVE", objective: "OUTCOME_SALES" },
  { id: "c2", name: "ASC_Scaling", status: "ACTIVE", effective_status: "ACTIVE", objective: "OUTCOME_SALES" },
];
const adsets = [
  { id: "as1", name: "Broad_25-54_Women", status: "ACTIVE", effective_status: "ACTIVE", campaign: campaigns[0], daily_budget: "5000" },
  { id: "as2", name: "Broad_All_Advantage+", status: "PAUSED", effective_status: "PAUSED", campaign: campaigns[0], daily_budget: "3000" },
  { id: "as3", name: "ASC_All", status: "ACTIVE", effective_status: "ACTIVE", campaign: campaigns[1], daily_budget: "20000" },
];

const files: (DriveFile & { parent: string })[] = [
  { id: "f_folder1", name: "Week 50 – Creatives", mimeType: "application/vnd.google-apps.folder", parent: "root" },
  { id: "f_folder2", name: "UGC Batch", mimeType: "application/vnd.google-apps.folder", parent: "root" },
  { id: "f1", name: "summer_hook_9x16.mp4", mimeType: "video/mp4", size: "9000000", parent: "f_folder1", videoMediaMetadata: { width: 1080, height: 1920, durationMillis: "21000" } },
  { id: "f2", name: "summer_hook_4x5.mp4", mimeType: "video/mp4", size: "8000000", parent: "f_folder1", videoMediaMetadata: { width: 1080, height: 1350, durationMillis: "21000" } },
  { id: "f3", name: "reviews_static_1x1.jpg", mimeType: "image/jpeg", size: "400000", parent: "f_folder1", imageMediaMetadata: { width: 1080, height: 1080 } },
  { id: "f4", name: "reviews_static_9x16.jpg", mimeType: "image/jpeg", size: "500000", parent: "f_folder1", imageMediaMetadata: { width: 1080, height: 1920 } },
  { id: "f5", name: "offer_20off_4x5.png", mimeType: "image/png", size: "600000", parent: "f_folder1", imageMediaMetadata: { width: 1080, height: 1350 } },
  { id: "f6", name: "founder_story.mp4", mimeType: "video/mp4", size: "15000000", parent: "f_folder2", videoMediaMetadata: { width: 1080, height: 1920, durationMillis: "45000" } },
  { id: "f7", name: "unboxing_emma.mp4", mimeType: "video/mp4", size: "12000000", parent: "f_folder2", videoMediaMetadata: { width: 1080, height: 1920, durationMillis: "32000" } },
];

export function driveList(folderId: string): DriveFile[] {
  return files.filter((f) => f.parent === folderId || (folderId === "shared1" && f.parent === "f_folder2"));
}
export function driveMeta(fid: string) {
  const f = files.find((x) => x.id === fid);
  if (!f) throw new Error("Not found");
  return { ...f, parents: [f.parent] };
}
export function driveBytes(_id: string, start?: number, end?: number): ArrayBuffer {
  return new ArrayBuffer(Math.max(1, (end ?? 1024) - (start ?? 0)));
}
const colors = ["#0ea5e9", "#f97316", "#10b981", "#8b5cf6", "#ef4444", "#eab308", "#14b8a6"];
export function driveThumb(fid: string) {
  const f = files.find((x) => x.id === fid);
  const m = f?.imageMediaMetadata || f?.videoMediaMetadata || { width: 1080, height: 1080 };
  const w = 300, h = Math.round((300 * m.height) / m.width);
  const c = colors[(fid.charCodeAt(fid.length - 1) || 0) % colors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/><text x="50%" y="50%" fill="white" font-family="sans-serif" font-size="18" text-anchor="middle">${f?.name || fid}</text>${f?.mimeType.startsWith("video") ? `<polygon points="${w / 2 - 15},${h / 2 + 20} ${w / 2 - 15},${h / 2 + 56} ${w / 2 + 17},${h / 2 + 38}" fill="white"/>` : ""}</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}

function insightsFor(i: number) {
  const spend = 40 + ((i * 137) % 900);
  const impressions = Math.round(spend * (60 + (i % 7) * 9));
  const purchases = Math.max(0, Math.round(spend / (18 + ((i * 13) % 40))));
  return {
    spend: String(spend),
    impressions: String(impressions),
    clicks: String(Math.round(impressions * (0.008 + (i % 5) * 0.003))),
    actions: [
      { action_type: "purchase", value: String(purchases) },
      { action_type: "lead", value: String(Math.round(purchases * 1.8)) },
      { action_type: "video_view", value: String(Math.round(impressions * (0.18 + (i % 6) * 0.04))) },
    ],
    action_values: [{ action_type: "purchase", value: String(purchases * (35 + (i % 4) * 10)) }],
    video_thruplay_watched_actions: [{ action_type: "video_view", value: String(Math.round(impressions * (0.05 + (i % 4) * 0.02))) }],
  };
}

export function graph(path: string, opts: { method?: string; params?: Record<string, any>; form?: FormData } = {}): any {
  const p = path.replace(/^https?:\/\/[^/]+\/v[\d.]+\//, "").split("?")[0];
  const method = opts.method || "GET";
  const params = opts.params || {};
  const ok = (data: any) => ({ data });
  if (method === "GET") {
    if (p === "me") return { id: "u1", name: "Demo Media Buyer" };
    if (p === "me/adaccounts") return ok(accounts);
    if (p === "me/businesses") return ok([]);
    if (p === "" && params.ids) return Object.fromEntries(String(params.ids).split(",").map((v) => [v, { thumbnails: { data: [{ uri: `data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><rect width='100%' height='100%' fill='#334155'/><circle cx='300' cy='300' r='60' fill='white'/></svg>")}`, width: 600, is_preferred: true }] } }]));
    if (p === "search") return ok([
      { key: "NL", type: "country", name: "Netherlands", country_code: "NL" },
      { key: "2711", type: "region", name: "Noord-Holland", region: "Noord-Holland", country_code: "NL" },
      { key: "1641839", type: "city", name: "Amsterdam", region: "Noord-Holland", country_code: "NL" },
    ].filter((x) => x.name.toLowerCase().includes(String(params.q || "").toLowerCase())));
    if (p.endsWith("/promote_pages") || p === "me/accounts") return ok(pages);
    if (p.endsWith("/page_backed_instagram_accounts")) return ok([]);
    if (p.endsWith("/instagram_accounts")) return ok([{ id: "ig1", username: "acme.skin" }, { id: "ig9", username: "acme.outlet" }]);
    if (/^p\d$/.test(p)) { const pg = pages.find((x) => x.id === p); return { id: p, access_token: "pagetoken", instagram_business_account: pg?.instagram_business_account }; }
    if (p.endsWith("/adspixels")) return ok([{ id: "px1", name: "Main Pixel" }]);
    if (p.endsWith("/campaigns")) return ok(campaigns);
    if (p.endsWith("/adsets")) return ok(adsets);
    if (p.endsWith("/posts") || p.endsWith("/ads_posts"))
      return ok([
        { id: "p1_9001", message: "Our best-selling serum is back 🔥", created_time: "2026-11-30T10:00:00+0000" },
        { id: "p1_9002", message: "What our customers say ⭐⭐⭐⭐⭐", created_time: "2026-11-20T10:00:00+0000" },
      ]);
    if (p.endsWith("/thumbnails")) return ok([{ uri: "https://placehold.co/600x600", is_preferred: true }]);
    if (p.endsWith("/previews")) return ok([{ body: '<div style="padding:24px;font-family:sans-serif">Meta preview (demo mode)</div>' }]);
    if (p.endsWith("/insights")) {
      const tr = typeof params.time_range === "string" ? JSON.parse(params.time_range) : params.time_range;
      const out: any[] = [];
      for (let d = new Date(tr.since + "T00:00:00Z"); d.toISOString().slice(0, 10) <= tr.until; d = new Date(d.getTime() + 86400000)) {
        const day = d.getUTCDate();
        const ins = insightsFor(day + (params.level === "ad" ? 3 : 0));
        const f = params.level === "ad" ? 0.15 : 1;
        out.push({ ...ins, spend: String(Number(ins.spend) * f), impressions: String(Math.round(Number(ins.impressions) * f)), date_start: d.toISOString().slice(0, 10) });
      }
      return ok(out);
    }
    if (p.endsWith("/ads")) {
      return ok(
        Array.from({ length: 14 }, (_, i) => ({
          id: `ad${i}`,
          name: ["summer_hook", "reviews_static", "offer_20off", "founder_story", "unboxing_emma", "ugc_testimonial_v2", "problem_solution"][i % 7] + `_2026-12-0${(i % 8) + 1}_${i % 2 ? "video" : "image"}`,
          effective_status: i % 4 === 0 ? "PAUSED" : "ACTIVE",
          adset: adsets[i % 3],
          created_time: `2026-12-0${(i % 8) + 1}T10:00:00+0000`,
          creative: { id: `cr${i}`, thumbnail_url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><rect width='100%' height='100%' fill='${colors[i % colors.length]}'/></svg>`)}`, ...(i % 2 ? { video_id: `v${i}` } : { object_type: "PHOTO" }) },
          insights: { data: [insightsFor(i)] },
        })),
      );
    }
    if (/^\d+$/.test(p) || p.startsWith("vid")) return { id: p, status: { video_status: "ready" } };
    return ok([]);
  }
  if (p.endsWith("/adimages")) return { images: { file: { hash: "hash_" + id() } } };
  if (p.endsWith("/advideos")) {
    const phase = params.upload_phase || opts.form?.get("upload_phase");
    if (phase === "start") return { upload_session_id: "s" + id(), video_id: "vid" + id(), start_offset: "0", end_offset: String(Math.min(Number(params.file_size), 4 * 1024 * 1024)) };
    if (phase === "transfer") {
      const so = Number(opts.form?.get("start_offset")) + 4 * 1024 * 1024;
      return { start_offset: String(so), end_offset: String(so + 4 * 1024 * 1024) };
    }
    return { success: true };
  }
  if (p.endsWith("/page_backed_instagram_accounts")) return { id: "pbia_" + id() };
  if (p.endsWith("/campaigns")) {
    const c = { id: "c" + id(), name: params.name, status: "PAUSED", effective_status: "PAUSED", objective: params.objective, daily_budget: params.daily_budget };
    campaigns.push(c as any);
    return { id: c.id };
  }
  if (p.endsWith("/adsets")) {
    const camp = campaigns.find((c) => c.id === params.campaign_id) || { id: params.campaign_id, name: "?" };
    const a = { id: "as" + id(), name: params.name, status: params.status, effective_status: params.status, campaign: camp, daily_budget: params.daily_budget };
    adsets.push(a as any);
    return { id: a.id };
  }
  if (p.endsWith("/copies")) return { copied_adset_id: id(), copied_campaign_id: id() };
  if (p.endsWith("/adcreatives") || p.endsWith("/ads")) return { id: id() };
  return { success: true };
}
