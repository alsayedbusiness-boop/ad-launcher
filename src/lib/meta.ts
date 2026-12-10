import { geoLocations, type NewAdSet, type NewCampaign, toMinor } from "./campaign-shared";
import { env } from "./env";
import { getSecret, getSetting, setSetting } from "./settings";
import * as mock from "./mock";

// Thin wrapper around the Meta Marketing (Graph) API.
const GRAPH = () => `https://graph.facebook.com/${env.metaApiVersion}`;
const GRAPH_VIDEO = () => `https://graph-video.facebook.com/${env.metaApiVersion}`;

export class MetaError extends Error {
  constructor(message: string, public code?: number, public subcode?: number, public raw?: any) {
    super(message);
  }
}

export async function metaToken(): Promise<string> {
  const t = await getSecret("meta_token");
  if (!t) throw new MetaError("Meta is not connected. Go to Settings → Connect Meta.");
  return t;
}

function friendly(err: any): string {
  const e = err?.error || err;
  const parts = [e?.error_user_title, e?.error_user_msg || e?.message].filter(Boolean);
  return parts.join(": ") || "Unknown Meta API error";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function graph<T = any>(
  pathOrUrl: string,
  opts: { method?: "GET" | "POST" | "DELETE"; params?: Record<string, any>; form?: FormData; video?: boolean; token?: string } = {},
): Promise<T> {
  if (env.demo) return mock.graph(pathOrUrl, opts) as T;
  const token = opts.token || (await metaToken());
  const method = opts.method || "GET";
  const base = opts.video ? GRAPH_VIDEO() : GRAPH();
  const url = new URL(pathOrUrl.startsWith("http") ? pathOrUrl : `${base}/${pathOrUrl.replace(/^\//, "")}`);
  const enc = (v: any) => (typeof v === "string" ? v : JSON.stringify(v));
  let body: any;
  if (method === "GET" || method === "DELETE") {
    for (const [k, v] of Object.entries(opts.params || {})) if (v !== undefined) url.searchParams.set(k, enc(v));
    url.searchParams.set("access_token", token);
  } else if (opts.form) {
    body = opts.form;
    body.set("access_token", token);
  } else {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(opts.params || {})) if (v !== undefined) p.set(k, enc(v));
    p.set("access_token", token);
    body = p;
  }
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { method, body, cache: "no-store" });
    const json: any = await res.json().catch(() => ({}));
    if (res.ok && !json.error) return json as T;
    const e = json.error || {};
    // Rate limits / transient errors: back off and retry a few times.
    const transient = [1, 2, 4, 17, 32, 613, 80004].includes(e.code) || e.is_transient || res.status >= 500;
    if (transient && attempt < 3) {
      await sleep(1500 * (attempt + 1) ** 2);
      continue;
    }
    throw new MetaError(friendly(json), e.code, e.error_subcode, json);
  }
}

// Follow paging.next until done (or until `max` rows).
export async function graphAll<T = any>(path: string, params: Record<string, any> = {}, max = 2000): Promise<T[]> {
  if (env.demo) return mock.graph(path, { params }).data as T[];
  let out: T[] = [];
  let page: any = await graph(path, { params: { limit: 200, ...params } });
  while (true) {
    out = out.concat(page.data || []);
    if (!page.paging?.next || out.length >= max) break;
    page = await graph(page.paging.next);
  }
  return out;
}

export const act = (id: string) => (id.startsWith("act_") ? id : `act_${id}`);

// ---------- Account discovery ----------
export async function listAdAccounts() {
  const fields = "id,name,account_status,currency,business{id,name}";
  const errors: string[] = [];
  const soft = (p: Promise<any[]>) => p.catch((e: any) => { errors.push(e?.message || String(e)); return [] as any[]; });
  const own = await soft(graphAll("me/adaccounts", { fields }));
  const map = new Map<string, any>(own.map((a: any) => [a.id, a]));
  // Accounts shared into the user's Business Manager(s).
  const businesses = await soft(graphAll("me/businesses", { fields: "id,name" }));
  for (const b of businesses) {
    for (const edge of ["client_ad_accounts", "owned_ad_accounts"]) {
      const accs = await soft(graphAll(`${b.id}/${edge}`, { fields }));
      for (const a of accs) if (!map.has(a.id)) map.set(a.id, a);
    }
  }
  if (!map.size) {
    // Explain why nothing came back instead of showing an empty list.
    const perms = await graph("me/permissions").then((r: any) => r.data || []).catch(() => []);
    const granted = perms.filter((p: any) => p.status === "granted").map((p: any) => p.permission);
    const missing = ["ads_management", "ads_read", "business_management"].filter((p) => !granted.includes(p));
    if (missing.length) throw new Error(`Meta login is missing permission(s): ${missing.join(", ")}. Reconnect with Facebook and allow them.`);
    if (errors.length) throw new Error(`Meta: ${errors[0]}`);
    throw new Error("Meta returned no ad accounts. Reconnect with Facebook and tick your Business and ad accounts in the dialog (choose \"Opt in to all\" or select them).");
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function listPages(adAccountId: string) {
  const full = "id,name,picture{url},instagram_business_account{id,username,profile_picture_url}";
  // If Meta refuses the Instagram fields (missing permission), still list the pages.
  const get = (path: string) =>
    graphAll(path, { fields: full }).catch(() => graphAll(path, { fields: "id,name,picture{url}" })).catch(() => [] as any[]);
  const promote = await get(`${act(adAccountId)}/promote_pages`);
  const mine = await get("me/accounts");
  const map = new Map<string, any>();
  for (const p of [...promote, ...mine]) if (!map.has(p.id)) map.set(p.id, p);
  return [...map.values()];
}

// Instagram accounts usable in ads: linked to the Page, available to the ad account,
// or owned by / shared with the user's Business Manager(s). Also returns why sources failed.
export async function listInstagramAccounts(adAccountId: string, pageId?: string, knownId?: string) {
  const notes: string[] = [];
  const soft = async <T,>(label: string, p: Promise<T>, empty: T): Promise<T> => {
    try { return await p; } catch (e: any) { notes.push(`${label}: ${e?.message || e}`); return empty; }
  };
  const out = new Map<string, { id: string; username: string; source: string }>();
  const add = (list: any[], source: string) => {
    for (const a of list) if (a?.id && !out.has(a.id)) out.set(a.id, { id: a.id, username: a.username || a.name || a.id, source });
  };
  const IG = "instagram_business_account{id,username},connected_instagram_account{id,username}";
  if (pageId) {
    const page: any = await soft("Page link", graph(pageId, { params: { fields: IG } }), {});
    add([page.instagram_business_account, page.connected_instagram_account].filter(Boolean), "Linked to the Page");
    if (!out.size) {
      // Same lookup with the Page's own token (works when the user token may not read it).
      const pt: any = await soft("Page token", graph(pageId, { params: { fields: "access_token" } }), {});
      if (pt.access_token) {
        const page2: any = await soft("Page link (page token)", graph(pageId, { params: { fields: IG }, token: pt.access_token }), {});
        add([page2.instagram_business_account, page2.connected_instagram_account].filter(Boolean), "Linked to the Page");
      }
    }
    add(await soft("Page Instagram accounts", graphAll(`${pageId}/instagram_accounts`, { fields: "id,username" }), [] as any[]), "Linked to the Page");
  }
  if (adAccountId) {
    add(await soft("Ad account", graphAll(`${act(adAccountId)}/instagram_accounts`, { fields: "id,username" }), [] as any[]), "Available to the ad account");
    add(await soft("Ad account (connected)", graphAll(`${act(adAccountId)}/connected_instagram_accounts`, { fields: "id,username" }), [] as any[]), "Available to the ad account");
  }
  const businesses = await soft("Businesses", graphAll("me/businesses", { fields: "id" }), [] as any[]);
  for (const b of businesses) {
    add(await soft("Business", graphAll(`${b.id}/instagram_accounts`, { fields: "id,username" }), [] as any[]), "Business Manager");
    add(await soft("Business (owned)", graphAll(`${b.id}/owned_instagram_accounts`, { fields: "id,username" }), [] as any[]), "Business Manager");
  }
  // An account ID the client already has (e.g. pasted): look up its @username.
  if (knownId && !out.has(knownId)) {
    const one: any = await soft("Instagram ID", graph(knownId, { params: { fields: "id,username" } }), {});
    out.set(knownId, { id: knownId, username: one.username || knownId, source: one.username ? "Saved" : "Saved (name not readable)" });
  }
  return { accounts: [...out.values()], notes };
}

// A "page-backed" Instagram account lets a Facebook Page run ads on Instagram without its own
// Instagram profile (what Ads Manager does when you pick "Use Facebook Page"). Get it, or create it.
export async function pageBackedInstagram(pageId: string) {
  const existing = await graphAll(`${pageId}/page_backed_instagram_accounts`, { fields: "id" }).catch(() => [] as any[]);
  if (existing[0]?.id) return existing[0].id as string;
  const pt: any = await graph(pageId, { params: { fields: "access_token" } });
  if (!pt.access_token) throw new MetaError("No access to this Page's token, so a Page-backed Instagram account could not be made");
  const opts = { token: pt.access_token };
  const again = await graphAll(`${pageId}/page_backed_instagram_accounts`, { fields: "id" }).catch(() => [] as any[]);
  if (again[0]?.id) return again[0].id as string;
  const r: any = await graph(`${pageId}/page_backed_instagram_accounts`, { method: "POST", ...opts });
  if (!r.id) throw new MetaError("Meta did not return a Page-backed Instagram account");
  return r.id as string;
}

export async function listPixels(adAccountId: string) {
  return graphAll(`${act(adAccountId)}/adspixels`, { fields: "id,name" }).catch(() => []);
}

export async function listCampaigns(adAccountId: string) {
  return graphAll(`${act(adAccountId)}/campaigns`, {
    fields: "id,name,status,effective_status,objective,daily_budget,lifetime_budget,created_time",
    filtering: [{ field: "effective_status", operator: "IN", value: ["ACTIVE", "PAUSED"] }],
  });
}

export async function listAdSets(adAccountId: string) {
  return graphAll(`${act(adAccountId)}/adsets`, {
    fields: "id,name,status,effective_status,campaign{id,name,objective},daily_budget,lifetime_budget,created_time",
    filtering: [{ field: "effective_status", operator: "IN", value: ["ACTIVE", "PAUSED", "CAMPAIGN_PAUSED"] }],
  });
}

// ---------- Duplication ----------
export async function copyAdSet(adsetId: string, newName: string, campaignId?: string) {
  const r: any = await graph(`${adsetId}/copies`, {
    method: "POST",
    params: { deep_copy: false, status_option: "PAUSED", ...(campaignId ? { campaign_id: campaignId } : {}) },
  });
  const id = r.copied_adset_id || r.ad_object_ids?.[0]?.copied_id;
  if (!id) throw new MetaError("Meta did not return the copied ad set id");
  await graph(id, { method: "POST", params: { name: newName } });
  return id as string;
}

export async function copyCampaign(campaignId: string, newName: string) {
  const r: any = await graph(`${campaignId}/copies`, { method: "POST", params: { deep_copy: false, status_option: "PAUSED" } });
  const id = r.copied_campaign_id || r.ad_object_ids?.[0]?.copied_id;
  if (!id) throw new MetaError("Meta did not return the copied campaign id");
  await graph(id, { method: "POST", params: { name: newName } });
  return id as string;
}


// ---------- Create campaigns and ad sets ----------
// Location search, like the Locations box in Ads Manager.
export async function searchLocations(q: string) {
  const r: any = await graph("search", {
    params: { type: "adgeolocation", q, location_types: JSON.stringify(["country", "region", "city", "zip", "geo_market"]), limit: 12 },
  });
  return (r.data || []).map((x: any) => ({ key: String(x.key), type: x.type, name: x.name, region: x.region, country: x.country_code || x.country_name }));
}

export async function createCampaign(adAccountId: string, c: NewCampaign, currency?: string) {
  if (c.cbo && !(c.dailyBudget! > 0)) throw new MetaError("Enter a daily campaign budget");
  const r: any = await graph(`${act(adAccountId)}/campaigns`, {
    method: "POST",
    params: {
      name: c.name,
      objective: c.objective,
      status: "PAUSED",
      buying_type: "AUCTION",
      special_ad_categories: c.specialCategory ? [c.specialCategory] : [],
      ...(c.cbo
        ? { daily_budget: toMinor(c.dailyBudget!, currency), bid_strategy: "LOWEST_COST_WITHOUT_CAP" }
        : { is_adset_budget_sharing_enabled: false }),
    },
  });
  return r.id as string;
}

export async function createAdSet(
  adAccountId: string,
  campaign: { id: string; objective: string; cbo: boolean },
  a: NewAdSet,
  opts: { pageId?: string; currency?: string },
) {
  const obj = campaign.objective;
  let optimization_goal = "LINK_CLICKS";
  let destination_type: string | undefined = "WEBSITE";
  let promoted_object: any;
  if (obj === "OUTCOME_SALES" || obj === "OUTCOME_LEADS") {
    if (!a.pixelId) throw new MetaError("Choose a pixel for a Sales or Leads campaign");
    optimization_goal = "OFFSITE_CONVERSIONS";
    promoted_object = { pixel_id: a.pixelId, custom_event_type: a.event || (obj === "OUTCOME_LEADS" ? "LEAD" : "PURCHASE") };
  } else if (obj === "OUTCOME_TRAFFIC") {
    optimization_goal = "LANDING_PAGE_VIEWS";
  } else if (obj === "OUTCOME_ENGAGEMENT") {
    optimization_goal = "POST_ENGAGEMENT";
    destination_type = "ON_POST";
    if (opts.pageId) promoted_object = { page_id: opts.pageId };
  } else if (obj === "OUTCOME_AWARENESS") {
    optimization_goal = "REACH";
    destination_type = undefined;
    if (opts.pageId) promoted_object = { page_id: opts.pageId };
  }
  if (!campaign.cbo && !(a.dailyBudget! > 0)) throw new MetaError("Enter a daily ad set budget");
  const geo = a.locations?.length ? geoLocations(a.locations) : { countries: a.countries };
  if (!Object.keys(geo).length || (!a.locations?.length && !a.countries.length)) throw new MetaError("Add at least one location");
  const targeting: any = {
    geo_locations: geo,
    age_min: a.ageMin,
    // Advantage+ audience requires age_max 65 (it is only a suggestion then).
    age_max: a.advantageAudience ? 65 : a.ageMax,
    targeting_automation: { advantage_audience: a.advantageAudience ? 1 : 0 },
  };
  if (a.gender === "men") targeting.genders = [1];
  if (a.gender === "women") targeting.genders = [2];
  const r: any = await graph(`${act(adAccountId)}/adsets`, {
    method: "POST",
    params: {
      name: a.name,
      campaign_id: campaign.id,
      status: a.active ? "ACTIVE" : "PAUSED",
      billing_event: "IMPRESSIONS",
      optimization_goal,
      destination_type,
      promoted_object,
      targeting,
      start_time: a.startTime || undefined,
      ...(campaign.cbo ? {} : { daily_budget: toMinor(a.dailyBudget!, opts.currency), bid_strategy: "LOWEST_COST_WITHOUT_CAP" }),
    },
  });
  return r.id as string;
}

// ---------- Media upload ----------
export async function uploadImage(adAccountId: string, filename: string, bytes: ArrayBuffer | Uint8Array) {
  const form = new FormData();
  form.set("filename", new Blob([bytes as any]), filename);
  const r: any = await graph(`${act(adAccountId)}/adimages`, { method: "POST", form });
  const img: any = Object.values(r.images || {})[0];
  if (!img?.hash) throw new MetaError("Image upload returned no hash");
  return img.hash as string;
}

export async function videoUploadStart(adAccountId: string, fileSize: number) {
  return graph<{ upload_session_id: string; video_id: string; start_offset: string; end_offset: string }>(
    `${act(adAccountId)}/advideos`,
    { method: "POST", video: true, params: { upload_phase: "start", file_size: fileSize } },
  );
}

export async function videoUploadChunk(adAccountId: string, sessionId: string, startOffset: number, chunk: ArrayBuffer) {
  const form = new FormData();
  form.set("upload_phase", "transfer");
  form.set("upload_session_id", sessionId);
  form.set("start_offset", String(startOffset));
  form.set("video_file_chunk", new Blob([chunk]), "chunk");
  return graph<{ start_offset: string; end_offset: string }>(`${act(adAccountId)}/advideos`, { method: "POST", video: true, form });
}

export async function videoUploadFinish(adAccountId: string, sessionId: string, title: string) {
  return graph(`${act(adAccountId)}/advideos`, {
    method: "POST",
    video: true,
    params: { upload_phase: "finish", upload_session_id: sessionId, title },
  });
}

export async function videoStatus(videoId: string) {
  const r: any = await graph(videoId, { params: { fields: "status" } });
  return r.status?.video_status as string; // ready | processing | error
}

export async function videoThumbnail(videoId: string) {
  const r: any = await graph(`${videoId}/thumbnails`, { params: { fields: "uri,is_preferred" } });
  const list = r.data || [];
  return (list.find((t: any) => t.is_preferred) || list[0])?.uri as string | undefined;
}

// ---------- Creatives & ads ----------
// Meta renames/retires Advantage+ creative feature keys now and then. When it rejects one,
// drop it, remember it, and try again, so a launch never fails on a retired key.
const DROPPED_KEY = "meta_dropped_features";
export async function createCreative(adAccountId: string, spec: Record<string, any>) {
  const dropped: string[] = (await getSetting<string[]>(DROPPED_KEY).catch(() => null)) || [];
  const features = () => spec.degrees_of_freedom_spec?.creative_features_spec as Record<string, any> | undefined;
  const strip = (key: string) => {
    const f = features();
    if (!f) return;
    delete f[key];
    if (!Object.keys(f).length) delete spec.degrees_of_freedom_spec;
  };
  for (const k of dropped) strip(k);
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      const r: any = await graph(`${act(adAccountId)}/adcreatives`, { method: "POST", params: spec });
      return r.id as string;
    } catch (e: any) {
      const m = String(e?.message || "").match(/Param key '([^']+)' in degrees_of_freedom_spec/);
      if (!m || !features()?.[m[1]]) throw e;
      strip(m[1]);
      if (!dropped.includes(m[1])) {
        dropped.push(m[1]);
        await setSetting(DROPPED_KEY, dropped).catch(() => {});
      }
    }
  }
  throw new MetaError("Meta kept rejecting creative enhancement settings. Turn off \"Send to Meta\" for enhancements and retry.");
}

export async function createAd(adAccountId: string, params: Record<string, any>) {
  const r: any = await graph(`${act(adAccountId)}/ads`, { method: "POST", params });
  return r.id as string;
}

// Create an ad that is switched ON but only starts at `startAt` (Ads Manager's ad scheduling).
// Safety: if Meta did not store the schedule, and the ad set itself does not start later anyway,
// the ad is paused so nothing spends early (the app's scheduler switches it on at `startAt`).
export async function createScheduledAd(adAccountId: string, params: Record<string, any>, startAt: string) {
  const start = new Date(startAt).getTime();
  let adId: string | undefined;
  try {
    adId = await createAd(adAccountId, { ...params, status: "ACTIVE", ad_schedule_start_time: Math.floor(start / 1000) });
    const r: any = await graph(adId, { params: { fields: "ad_schedule_start_time" } }).catch(() => ({}));
    const got = r.ad_schedule_start_time ? new Date(isNaN(+r.ad_schedule_start_time) ? r.ad_schedule_start_time : +r.ad_schedule_start_time * 1000).getTime() : 0;
    if (got && Math.abs(got - start) < 120_000) return adId;
  } catch (e: any) {
    if (!/ad_schedule|schedule/i.test(String(e?.message))) throw e;
  }
  const set: any = await graph(params.adset_id, { params: { fields: "start_time" } }).catch(() => ({}));
  const adsetLater = set.start_time && new Date(set.start_time).getTime() >= start - 60_000;
  if (!adId) adId = await createAd(adAccountId, { ...params, status: adsetLater ? "ACTIVE" : "PAUSED" });
  else if (!adsetLater) await setStatus(adId, "PAUSED");
  return adId;
}

export async function setStatus(objectId: string, status: "ACTIVE" | "PAUSED") {
  return graph(objectId, { method: "POST", params: { status } });
}

export async function adPreview(adId: string, format = "MOBILE_FEED_STANDARD") {
  const r: any = await graph(`${adId}/previews`, { params: { ad_format: format } });
  return r.data?.[0]?.body as string | undefined;
}

export async function pagePosts(pageId: string) {
  if (env.demo) return mock.graph(`${pageId}/posts`, {}).data as any[];
  const fields = "id,message,full_picture,created_time,permalink_url";
  try {
    const r: any = await graph(`${pageId}/ads_posts`, { params: { fields, include_inline_create: true, limit: 50 } });
    return r.data || [];
  } catch {
    // Fall back to regular page posts using the Page's own token.
    const page: any = await graph(pageId, { params: { fields: "access_token" } });
    const r: any = await graph(`${pageId}/posts`, { params: { fields, limit: 50 }, token: page.access_token });
    return r.data || [];
  }
}
