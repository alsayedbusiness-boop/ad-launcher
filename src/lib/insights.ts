import { act, graphAll } from "./meta";

export const DATE_PRESETS = ["today", "yesterday", "last_3d", "last_7d", "last_14d", "last_30d", "this_month", "last_month", "maximum"] as const;

export type AdRow = {
  id: string;
  name: string;
  status: string;
  adset: string;
  campaign: string;
  thumb?: string;
  spend: number;
  impressions: number;
  clicks: number;
  results: number;
  revenue: number;
  videoViews: number;
  thruplays: number;
  ctr: number;
  cpc: number;
  cpm: number;
  cpa: number;
  roas: number;
  hookRate: number;
  holdRate: number;
};

const num = (v: any) => (v === undefined || v === null || v === "" ? 0 : Number(v));
const action = (list: any[] | undefined, type: string) =>
  (list || []).filter((a) => a.action_type === type).reduce((s, a) => s + num(a.value), 0);

export function computeRow(base: { id: string; name: string; status: string; adset: string; campaign: string; thumb?: string }, ins: any, resultAction: string): AdRow {
  const spend = num(ins?.spend), impressions = num(ins?.impressions), clicks = num(ins?.clicks);
  const results = action(ins?.actions, resultAction);
  const revenue = action(ins?.action_values, resultAction);
  const videoViews = action(ins?.actions, "video_view");
  const thruplays = action(ins?.video_thruplay_watched_actions, "video_view");
  const div = (a: number, b: number) => (b ? a / b : 0);
  return {
    ...base, spend, impressions, clicks, results, revenue, videoViews, thruplays,
    ctr: div(clicks, impressions) * 100,
    cpc: div(spend, clicks),
    cpm: div(spend, impressions) * 1000,
    cpa: div(spend, results),
    roas: div(revenue, spend),
    hookRate: div(videoViews, impressions) * 100,
    holdRate: div(thruplays, impressions) * 100,
  };
}

export async function adReport(adAccountId: string, datePreset: string, resultAction = "purchase"): Promise<AdRow[]> {
  const insFields = "spend,impressions,clicks,actions,action_values,video_thruplay_watched_actions";
  const ads = await graphAll(`${act(adAccountId)}/ads`, {
    fields: `id,name,effective_status,adset{name},campaign{name},creative{thumbnail_url},insights.date_preset(${datePreset}){${insFields}}`,
    filtering: [{ field: "effective_status", operator: "IN", value: ["ACTIVE", "PAUSED", "ADSET_PAUSED", "CAMPAIGN_PAUSED"] }],
    thumbnail_width: 200,
    thumbnail_height: 200,
  }, 3000);
  return ads
    .filter((a: any) => a.insights?.data?.length)
    .map((a: any) =>
      computeRow(
        { id: a.id, name: a.name, status: a.effective_status, adset: a.adset?.name || "", campaign: a.campaign?.name || a.adset?.campaign?.name || "", thumb: a.creative?.thumbnail_url },
        a.insights.data[0],
        resultAction,
      ),
    );
}

// Combine ads that share the same name (the same creative launched into several ad sets).
export function byCreative(rows: AdRow[]): (AdRow & { ads: number })[] {
  const map = new Map<string, AdRow[]>();
  for (const r of rows) map.set(r.name, [...(map.get(r.name) || []), r]);
  return [...map.entries()].map(([name, list]) => {
    const sum = (k: keyof AdRow) => list.reduce((s, r) => s + (r[k] as number), 0);
    const agg = computeRow(
      { id: list[0].id, name, status: list.some((r) => r.status === "ACTIVE") ? "ACTIVE" : list[0].status, adset: `${list.length} ad set(s)`, campaign: [...new Set(list.map((r) => r.campaign))].join(", "), thumb: list[0].thumb },
      {
        spend: sum("spend"), impressions: sum("impressions"), clicks: sum("clicks"),
        actions: [{ action_type: "x", value: sum("results") }, { action_type: "video_view", value: sum("videoViews") }],
        action_values: [{ action_type: "x", value: sum("revenue") }],
        video_thruplay_watched_actions: [{ action_type: "video_view", value: sum("thruplays") }],
      },
      "x",
    );
    return { ...agg, ads: list.length };
  });
}
