import { act, graph, graphAll } from "./meta";
import { addRaw, derive, emptyRaw, type Raw } from "./metrics";

export const DATE_PRESETS = ["today", "yesterday", "last_3d", "last_7d", "last_14d", "last_30d", "this_month", "last_month", "maximum"] as const;

export type AdBase = {
  id: string; name: string; status: string; adset: string; campaign: string;
  thumb?: string; image?: string; video?: string; videoId?: string; kind?: "video" | "image" | "mixed"; created?: string; ids?: string[];
};
export type AdRow = AdBase & Raw & Record<string, any>;

const INS_FIELDS = "spend,impressions,reach,clicks,inline_link_clicks,actions,action_values,video_thruplay_watched_actions,video_p25_watched_actions,video_p50_watched_actions,video_p75_watched_actions,video_p100_watched_actions";

const num = (v: any) => (v === undefined || v === null || v === "" ? 0 : Number(v));
const action = (list: any[] | undefined, ...types: string[]) =>
  (list || []).filter((a) => types.includes(a.action_type)).reduce((s, a) => s + num(a.value), 0);
// Meta reports some events under several names; take the first one that has data.
const first = (list: any[] | undefined, types: string[]) => {
  for (const t of types) { const v = action(list, t); if (v) return v; }
  return 0;
};
const resultTypes = (ra: string) =>
  ra === "purchase" ? ["purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase"]
  : ra === "lead" ? ["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"]
  : [ra];

export function rawFrom(ins: any, resultAction: string): Raw {
  const types = resultTypes(resultAction);
  return {
    spend: num(ins?.spend), impressions: num(ins?.impressions), reach: num(ins?.reach),
    clicks: num(ins?.clicks), linkClicks: num(ins?.inline_link_clicks) || action(ins?.actions, "link_click"),
    results: first(ins?.actions, types), revenue: first(ins?.action_values, types),
    addToCart: first(ins?.actions, ["add_to_cart", "omni_add_to_cart", "offsite_conversion.fb_pixel_add_to_cart"]),
    checkouts: first(ins?.actions, ["initiate_checkout", "omni_initiated_checkout", "offsite_conversion.fb_pixel_initiate_checkout"]),
    landingViews: first(ins?.actions, ["landing_page_view", "omni_landing_page_view"]),
    videoViews: action(ins?.actions, "video_view"),
    thruplays: action(ins?.video_thruplay_watched_actions, "video_view"),
    p25: action(ins?.video_p25_watched_actions, "video_view"),
    p50: action(ins?.video_p50_watched_actions, "video_view"),
    p75: action(ins?.video_p75_watched_actions, "video_view"),
    p100: action(ins?.video_p100_watched_actions, "video_view"),
  };
}

export function rowFrom(base: AdBase, raw: Raw): AdRow {
  return { ...base, ...raw, ...derive(raw), raw } as AdRow;
}

// Kept for older callers: one row from a base and a Meta insights object.
export function computeRow(base: AdBase, ins: any, resultAction: string): AdRow {
  return rowFrom(base, rawFrom(ins, resultAction));
}

function kindOf(cr: any): AdBase["kind"] {
  const v = !!(cr?.video_id || cr?.object_type === "VIDEO" || cr?.asset_feed_spec?.videos?.length);
  const i = !!(cr?.image_hash || cr?.image_url || cr?.asset_feed_spec?.images?.length || cr?.object_type === "PHOTO" || cr?.object_type === "SHARE");
  return v && cr?.asset_feed_spec?.images?.length ? "mixed" : v ? "video" : i ? "image" : undefined;
}

export function rangeParams(r: { preset?: string; since?: string; until?: string }) {
  return r.since && r.until ? `time_range({"since":"${r.since}","until":"${r.until}"})` : `date_preset(${r.preset || "last_7d"})`;
}

export async function adReport(adAccountId: string, datePreset: string, resultAction = "purchase", range?: { since: string; until: string }): Promise<AdRow[]> {
  const ads = await graphAll(`${act(adAccountId)}/ads`, {
    fields: `id,name,effective_status,created_time,adset{name},campaign{name},creative{thumbnail_url,image_url,video_id,object_type,object_story_spec{video_data{video_id,image_url},link_data{picture}},asset_feed_spec{images{url,hash},videos{video_id,thumbnail_url}}},insights.${rangeParams(range || { preset: datePreset })}{${INS_FIELDS}}`,
    filtering: [{ field: "effective_status", operator: "IN", value: ["ACTIVE", "PAUSED", "ADSET_PAUSED", "CAMPAIGN_PAUSED"] }],
    thumbnail_width: 1080,
    thumbnail_height: 1080,
  }, 3000);
  const live = ads.filter((a: any) => a.insights?.data?.length);
  const vid = (cr: any) => cr?.video_id || cr?.object_story_spec?.video_data?.video_id || cr?.asset_feed_spec?.videos?.[0]?.video_id;
  const media = await videoMedia([...new Set(live.map((a: any) => vid(a.creative)).filter(Boolean))] as string[]);
  return live.map((a: any) => {
    const cr = a.creative || {};
    const v = vid(cr) ? media[vid(cr)] : undefined;
    const image = cr.image_url || cr.asset_feed_spec?.images?.[0]?.url || cr.object_story_spec?.link_data?.picture;
    return rowFrom(
      {
        id: a.id, name: a.name, status: a.effective_status, adset: a.adset?.name || "", campaign: a.campaign?.name || "",
        thumb: v?.thumb || cr.object_story_spec?.video_data?.image_url || cr.thumbnail_url, image: v ? undefined : image,
        video: v?.source, videoId: vid(cr), kind: kindOf(cr), created: a.created_time, ids: [a.id],
      },
      rawFrom(a.insights.data[0], resultAction),
    );
  });
}

// Sharp cover image + playable file for each video (50 per request).
async function videoMedia(ids: string[]) {
  const out: Record<string, { thumb?: string; source?: string }> = {};
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const r: any = await graph("", { params: { ids: chunk.join(","), fields: "source,picture,thumbnails{uri,width,is_preferred}" } }).catch(() => ({}));
    for (const id of chunk) {
      const v = r?.[id];
      if (!v) continue;
      const th = (v.thumbnails?.data || []).sort((a: any, b: any) => (b.is_preferred ? 1 : 0) - (a.is_preferred ? 1 : 0) || (b.width || 0) - (a.width || 0))[0];
      out[id] = { thumb: th?.uri || v.picture, source: v.source };
    }
  }
  return out;
}

// Combine ads that share the same name (the same creative launched into several ad sets).
export function byCreative(rows: AdRow[]): (AdRow & { ads: number })[] {
  const map = new Map<string, AdRow[]>();
  for (const r of rows) map.set(r.name, [...(map.get(r.name) || []), r]);
  return [...map.entries()].map(([name, list]) => {
    const raw = list.reduce((s, r) => addRaw(s, r.raw), emptyRaw());
    const top = [...list].sort((a, b) => b.spend - a.spend)[0];
    const row = rowFrom(
      {
        id: top.id, name, status: list.some((r) => r.status === "ACTIVE") ? "ACTIVE" : top.status,
        adset: [...new Set(list.map((r) => r.adset))].join(", "), campaign: [...new Set(list.map((r) => r.campaign))].join(", "),
        thumb: top.thumb, image: top.image, video: top.video, videoId: top.videoId, kind: top.kind, created: list.map((r) => r.created || "").sort()[0], ids: list.map((r) => r.id),
      },
      raw,
    );
    return { ...row, ads: list.length };
  });
}

// ---------- Time series ----------
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

// Turn a preset into explicit dates, plus the period just before it (same length) for comparison.
export function periods(preset: string, today = new Date()) {
  const t = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  let since: Date, until: Date;
  const lastN = (n: number) => { until = addDays(t, -1); since = addDays(t, -n); };
  switch (preset) {
    case "today": since = until = t; break;
    case "yesterday": since = until = addDays(t, -1); break;
    case "last_3d": lastN(3); break;
    case "last_14d": lastN(14); break;
    case "last_30d": lastN(30); break;
    case "this_month": since = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1)); until = t; break;
    case "last_month": since = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1)); until = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 0)); break;
    case "maximum": lastN(90); break;
    default: lastN(7);
  }
  const days = Math.round((until!.getTime() - since!.getTime()) / 86400000) + 1;
  const prevUntil = addDays(since!, -1), prevSince = addDays(prevUntil, -(days - 1));
  return { cur: { since: iso(since!), until: iso(until!) }, prev: { since: iso(prevSince), until: iso(prevUntil) }, days };
}

export type DayRow = { date: string } & Raw;

// Daily totals for an account, optionally only for some ads.
export async function daily(adAccountId: string, range: { since: string; until: string }, resultAction: string, adIds?: string[]): Promise<DayRow[]> {
  const params: Record<string, any> = {
    fields: INS_FIELDS,
    time_range: JSON.stringify(range),
    time_increment: 1,
    level: adIds?.length ? "ad" : "account",
  };
  if (adIds?.length) params.filtering = [{ field: "ad.id", operator: "IN", value: adIds }];
  const list = await graphAll(`${act(adAccountId)}/insights`, params, 5000);
  const byDay = new Map<string, Raw>();
  for (const r of list) byDay.set(r.date_start, addRaw(byDay.get(r.date_start) || emptyRaw(), rawFrom(r, resultAction)));
  const out: DayRow[] = [];
  for (let d = new Date(range.since + "T00:00:00Z"); iso(d) <= range.until; d = addDays(d, 1)) out.push({ date: iso(d), ...(byDay.get(iso(d)) || emptyRaw()) });
  return out;
}

export const sumDays = (rows: DayRow[]) => rows.reduce((s, r) => addRaw(s, r), emptyRaw());

// ---------- Creative context for analysis ----------
// The ad's copy (all text variants) and, for videos, several frames Meta made across the video.
export async function creativeContext(adId: string, videoId?: string) {
  const ad: any = await graph(adId, { params: { fields: "creative{body,title,object_story_spec{link_data{message,name},video_data{message,title}},asset_feed_spec{bodies{text},titles{text}}}" } }).catch(() => ({}));
  const cr = ad?.creative || {};
  const uniq = (l: (string | undefined)[]) => [...new Set(l.map((s) => (s || "").trim()).filter(Boolean))];
  const bodies = uniq([...(cr.asset_feed_spec?.bodies || []).map((b: any) => b.text), cr.body, cr.object_story_spec?.link_data?.message, cr.object_story_spec?.video_data?.message]);
  const titles = uniq([...(cr.asset_feed_spec?.titles || []).map((b: any) => b.text), cr.title, cr.object_story_spec?.link_data?.name, cr.object_story_spec?.video_data?.title]);
  let frames: string[] = [];
  if (videoId) {
    const v: any = await graph(videoId, { params: { fields: "thumbnails{uri,width,is_preferred}" } }).catch(() => ({}));
    const list = (v?.thumbnails?.data || []) as { uri: string; width?: number; is_preferred?: boolean }[];
    // Preferred (cover) first, then the rest in Meta's order; at most 6.
    frames = uniq([...list.filter((t) => t.is_preferred), ...list.filter((t) => !t.is_preferred)].map((t) => t.uri)).slice(0, 6);
  }
  return { bodies, titles, frames };
}
