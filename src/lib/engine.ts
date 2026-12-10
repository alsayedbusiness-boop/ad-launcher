import { db } from "./db";
import * as meta from "./meta";
import { getSetting, setSetting } from "./settings";
import * as drive from "./drive";
import { applyTemplate, applyUtm, today } from "./naming";
import { buildCreativeSpec, buildPostCreativeSpec, parseItemKey, textVariants, variantKey } from "./creative";

const ASSET_COUNT = /asset count|one (body|title|description)|multiple (bodies|titles|text)|link field is required|link_url/i;
import type { AssetState, BatchConfig } from "./types";

// The launch engine works in small steps so it fits inside serverless time limits.
// The browser (or the cron job) calls stepBatch() repeatedly until the batch is finished.

export async function log(batchId: string, message: string, level: "info" | "error" | "warn" = "info") {
  await db.insert("logs", { batch_id: batchId, message, level });
}

export function itemNames(cfg: BatchConfig, batchName: string) {
  const items: { group_key: string; adset_id: string; adset_name: string; ad_name: string }[] = [];
  let n = 1;
  for (const as of cfg.adsets) {
    for (const g of cfg.groups) {
      const kinds = new Set(g.files.map((f) => (f.mimeType.startsWith("video") ? "video" : "image")));
      const vars = {
        filename: g.baseName, date: today(), client: cfg.clientName, adset: as.name, campaign: as.campaignName,
        type: kinds.size > 1 ? "mixed" : [...kinds][0], ratio: g.files.map((f) => f.ratio).join("+"), n: n, batch: batchName,
      };
      const custom = cfg.overrides?.[g.key]?.adName;
      // One ad per creative: every size and every text goes into the same ad.
      items.push({ group_key: g.key, adset_id: as.id, adset_name: as.name, ad_name: custom || applyTemplate(cfg.naming, vars) });
      n++;
    }
    for (const p of cfg.posts || []) {
      const vars = { filename: p.label, date: today(), client: cfg.clientName, adset: as.name, campaign: as.campaignName, type: "post", ratio: "", n, batch: batchName };
      items.push({ group_key: `post:${p.objectStoryId}`, adset_id: as.id, adset_name: as.name, ad_name: applyTemplate(cfg.naming, vars) });
      n++;
    }
  }
  return items;
}

export function validate(cfg: BatchConfig) {
  const errs: string[] = [];
  if (!cfg.adAccountId) errs.push("Choose an ad account");
  if (!cfg.pageId) errs.push("Choose a Facebook Page");
  if (!cfg.adsets?.length) errs.push("Choose at least one ad set");
  if (!cfg.groups?.length && !cfg.posts?.length) errs.push("Add creatives or existing posts");
  if (cfg.groups?.length) {
    if (!cfg.copy?.link?.trim() && !Object.values(cfg.overrides || {}).every((o) => o.link)) errs.push("Add a website link");
    if (!cfg.copy?.bodies?.some((b) => b.trim())) errs.push("Add at least one primary text");
  }
  return errs;
}

export async function prepareBatch(batchId: string) {
  const batch = await db.get("batches", { id: batchId });
  if (!batch) throw new Error("Batch not found");
  const cfg = batch.config as BatchConfig;
  const errs = validate(cfg);
  if (errs.length) throw new Error(errs.join(". "));

  const existing = await db.list("batch_items", { eq: { batch_id: batchId } });
  if (existing.length) {
    // Retry: re-plan everything that is not created yet (the plan may have changed,
    // e.g. an ad split into one ad per text variant), keep what is already live.
    const done = existing.filter((i) => i.status === "done" || i.ad_id);
    const doneKeys = new Set(done.map((i) => `${i.group_key}|${i.adset_id}`));
    for (const it of existing.filter((i) => !(i.status === "done" || i.ad_id))) await db.remove("batch_items", { id: it.id });
    let idx = Math.max(-1, ...existing.map((i) => i.idx ?? 0)) + 1;
    const rows = itemNames(cfg, batch.name)
      .filter((r) => !doneKeys.has(`${r.group_key}|${r.adset_id}`))
      .map((r) => ({ ...r, batch_id: batchId, idx: idx++ }));
    if (rows.length) await db.insert("batch_items", rows);
  } else {
    const rows = itemNames(cfg, batch.name).map((r, idx) => ({ ...r, batch_id: batchId, idx }));
    if (rows.length) await db.insert("batch_items", rows);
  }
  const assets: Record<string, AssetState> = { ...(batch.assets || {}) };
  for (const g of cfg.groups) {
    for (const f of g.files) {
      if (!assets[f.id] || assets[f.id].status === "error")
        assets[f.id] = { kind: f.mimeType.startsWith("video") ? "video" : "image", name: f.name, size: f.size, status: "pending" };
    }
    if (g.thumbnailFileId && (!assets[g.thumbnailFileId] || assets[g.thumbnailFileId].status === "error"))
      assets[g.thumbnailFileId] = { kind: "image", name: "thumbnail", status: "pending" };
  }
  await db.update("batches", { id: batchId }, {
    status: "launching", assets, launched_at: batch.launched_at || new Date().toISOString(), updated_at: new Date().toISOString(),
  });
  await log(batchId, `Launch started: ${rowsCount(cfg)} ads into ${cfg.adsets.length} ad set(s)`);
}
// Retry only the failed ads (all of them, or the ones picked). Ads that were created stay as they are;
// the plan is not rebuilt, so nothing can be created twice.
export async function retryItems(batchId: string, itemIds?: string[]) {
  const batch = await db.get("batches", { id: batchId });
  if (!batch) throw new Error("Batch not found");
  if (batch.status === "launching") throw new Error("This batch is still running");
  const cfg = batch.config as BatchConfig;
  const items = (await db.list("batch_items", { eq: { batch_id: batchId } }))
    .filter((i) => i.status === "error" && !i.ad_id && (!itemIds?.length || itemIds.includes(i.id)));
  if (!items.length) throw new Error("No failed ads to retry");
  const assets: Record<string, AssetState> = { ...(batch.assets || {}) };
  const groups = new Map(cfg.groups.map((g) => [g.key, g]));
  for (const it of items) {
    const g = groups.get(parseItemKey(it.group_key).groupKey);
    // Media that failed to upload is uploaded again.
    for (const fid of g ? [...g.files.map((f) => f.id), ...(g.thumbnailFileId ? [g.thumbnailFileId] : [])] : []) {
      const a = assets[fid];
      if (a?.status === "error") assets[fid] = { kind: a.kind, name: a.name, size: a.size, status: "pending" };
    }
    await db.update("batch_items", { id: it.id }, { status: "pending", error: null, updated_at: new Date().toISOString() });
  }
  await db.update("batches", { id: batchId }, { status: "launching", assets, finished_at: null, updated_at: new Date().toISOString() });
  await log(batchId, `Retry: ${items.map((i) => i.ad_name).join(", ")}`);
}

const rowsCount = (cfg: BatchConfig) => cfg.adsets.length * (cfg.groups.length + (cfg.posts?.length || 0));

// Network hiccups (Drive, Meta or the database) are retried a few times before an upload counts as failed.
const TRANSIENT = /fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up|network|timed? ?out|\b50[234]\b|temporarily unavailable|try again/i;
async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e: any) {
      if (i >= tries || !TRANSIENT.test(String(e?.message || e))) throw e;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function advanceAsset(batchId: string, adAccountId: string, fileId: string, a: AssetState, deadline: number): Promise<AssetState> {
  try {
    if (a.kind === "image") {
      const bytes = await withRetry(() => drive.downloadRange(fileId));
      const hash = await withRetry(() => meta.uploadImage(adAccountId, a.name, bytes));
      await log(batchId, `Image uploaded: ${a.name}`);
      return { ...a, status: "ready", hash };
    }
    // Video: chunked transfer Drive -> Meta.
    if (a.status === "pending") {
      const size = a.size || Number((await drive.fileMeta(fileId)).size || 0);
      const s = await meta.videoUploadStart(adAccountId, size);
      a = { ...a, size, status: "uploading", sessionId: s.upload_session_id, videoId: s.video_id, offset: Number(s.start_offset), end: Number(s.end_offset) } as any;
      await log(batchId, `Uploading video: ${a.name} (${Math.round(size / 1e6)} MB)`);
    }
    if (a.status === "uploading") {
      let start = a.offset || 0;
      let end = (a as any).end as number;
      while (start < end && start < (a.size || 0) && Date.now() < deadline) {
        const chunk = await withRetry(() => drive.downloadRange(fileId, start, end));
        const r = await withRetry(() => meta.videoUploadChunk(adAccountId, a.sessionId!, start, chunk));
        start = Number(r.start_offset);
        end = Number(r.end_offset);
      }
      a = { ...a, offset: start, end } as any;
      if (start >= end || start >= (a.size || 0)) {
        await meta.videoUploadFinish(adAccountId, a.sessionId!, a.name);
        a = { ...a, status: "processing" };
        await log(batchId, `Video uploaded, Meta is processing: ${a.name}`);
      }
      return a;
    }
    if (a.status === "processing") {
      const st = await meta.videoStatus(a.videoId!);
      if (st === "ready") {
        const thumbUrl = await meta.videoThumbnail(a.videoId!);
        await log(batchId, `Video ready: ${a.name}`);
        return { ...a, status: "ready", thumbUrl };
      }
      if (st === "error") throw new Error("Meta could not process this video");
      return a;
    }
    return a;
  } catch (e: any) {
    await log(batchId, `Upload failed for ${a.name}: ${e.message}`, "error");
    return { ...a, status: "error", error: e.message };
  }
}

export type Progress = {
  status: string;
  total: number;
  done: number;
  errors: number;
  assets: { total: number; ready: number; processing: number };
  waiting: boolean;
};

export async function progressOf(batchId: string): Promise<Progress> {
  const batch = await db.get("batches", { id: batchId });
  const items = await db.list("batch_items", { eq: { batch_id: batchId } });
  const assets = Object.values((batch?.assets || {}) as Record<string, AssetState>);
  return {
    status: batch?.status,
    total: items.length,
    done: items.filter((i) => i.status === "done").length,
    errors: items.filter((i) => i.status === "error").length,
    assets: { total: assets.length, ready: assets.filter((a) => a.status === "ready").length, processing: assets.filter((a) => a.status === "processing").length },
    waiting: false,
  };
}

export async function stepBatch(batchId: string, budgetMs = 40_000): Promise<Progress> {
  const deadline = Date.now() + budgetMs;
  if (!(await db.claimLock(batchId, Math.ceil(budgetMs / 1000) + 20))) return { ...(await progressOf(batchId)), waiting: true };
  let waiting = false;
  try {
    const batch = await db.get("batches", { id: batchId });
    if (!batch || batch.status !== "launching") return await progressOf(batchId);
    let cfg = batch.config as BatchConfig;
    const assets: Record<string, AssetState> = batch.assets || {};
    const save = () => db.update("batches", { id: batchId }, { assets, updated_at: new Date().toISOString() });

    // Phase 1: media uploads.
    for (const [fid, a] of Object.entries(assets)) {
      if (Date.now() > deadline) break;
      if (a.status === "ready" || a.status === "error") continue;
      assets[fid] = await advanceAsset(batchId, cfg.adAccountId, fid, a, deadline);
      await save();
    }

    // Phase 2: creatives + ads whose media is ready.
    const items = await db.list("batch_items", { eq: { batch_id: batchId }, order: { col: "idx" } });

    // No Instagram account chosen: use the Page's "page-backed" Instagram account, like Ads Manager does.
    if (!cfg.igUserId && cfg.pageId && items.some((i) => i.status === "pending" && !i.group_key.startsWith("post:"))) {
      try {
        const ig = await meta.pageBackedInstagram(cfg.pageId);
        cfg = { ...cfg, igUserId: ig };
        await db.update("batches", { id: batchId }, { config: cfg });
        await log(batchId, "No Instagram account chosen: using the Facebook Page's page-backed Instagram account");
      } catch (e: any) {
        await log(batchId, `Could not set up a page-backed Instagram account: ${e.message}`, "warn");
      }
    }
    const groups = new Map(cfg.groups.map((g) => [g.key, g]));
    for (const it of items) {
      if (Date.now() > deadline) break;
      if (it.status !== "pending") continue;
      const { groupKey, variant } = parseItemKey(it.group_key);
      const g = groups.get(groupKey);
      const vars = { filename: g?.baseName || it.ad_name, adset: it.adset_name, client: cfg.clientName, date: today(), ad_name: it.ad_name };
      const urlTags = applyUtm(cfg.copy.utm, vars);
      try {
        let spec: Record<string, any>;
        if (it.group_key.startsWith("post:")) {
          spec = buildPostCreativeSpec(cfg, it.group_key.slice(5), it.ad_name, urlTags);
        } else {
          if (!g) throw new Error("Creative group missing from batch");
          const files = [...g.files.map((f) => f.id), ...(g.thumbnailFileId ? [g.thumbnailFileId] : [])];
          const failed = files.map((f) => assets[f]).find((a) => a?.status === "error");
          if (failed) throw new Error(`Upload failed: ${failed.name} – ${failed.error}`);
          if (files.some((f) => assets[f]?.status !== "ready")) { waiting = true; continue; }
          spec = buildCreativeSpec(cfg, g, assets, it.ad_name, urlTags, variant);
        }
        let creativeId = it.creative_id as string | undefined;
        if (!creativeId) {
          const n = g && variant === undefined && g.files.length > 1 ? textVariants(cfg, g) : 1;
          try {
            // Several ways to put all texts + all sizes in one ad; Meta accepts different ones per account/version.
            // (Layouts that also send link_data are left out: Meta accepts them, but Ads Manager then shows the ad without media.)
            const layouts: [boolean, boolean][] = n < 2 ? [[false, false]] : [[false, false], [true, false]];
            const okLayout = (await getSetting<number>("creative_layout_v2").catch(() => null)) ?? 0;
            const order = [layouts[okLayout] || layouts[0], ...layouts.filter((l, i) => i !== okLayout)];
            let last: any;
            for (const [li, [linkLabels, linkData]] of order.entries()) {
              try {
                creativeId = await meta.createCreative(cfg.adAccountId, li === 0 && n < 2 ? spec : buildCreativeSpec(cfg, g!, assets, it.ad_name, urlTags, undefined, "flex", linkLabels, linkData));
                const idx = layouts.findIndex((l) => l[0] === linkLabels && l[1] === linkData);
                if (n >= 2 && idx !== okLayout) await setSetting("creative_layout_v2", idx).catch(() => {});
                break;
              } catch (e: any) {
                last = e;
                if (!ASSET_COUNT.test(e.message) || n < 2) throw e;
                await log(batchId, `Layout ${li + 1}/${order.length} refused for ${it.ad_name}: ${e.message}`, "warn");
              }
            }
            if (!creativeId) throw last;
          } catch (e: any) {
            // Meta refused several texts together with size-specific media. Never make extra ads:
            // make this ONE ad with all sizes and the first text/headline, and say which texts to add by hand.
            if (!ASSET_COUNT.test(e.message) || n < 2) throw e;
            await log(batchId, `Meta: ${e.message}`, "warn");
            const cid = await meta.createCreative(cfg.adAccountId, buildCreativeSpec(cfg, g!, assets, it.ad_name, urlTags, 0));
            const adId = await launchAd(cfg, { name: it.ad_name, adset_id: it.adset_id, creative: { creative_id: cid } });
            await db.update("batch_items", { id: it.id }, { status: "done", ad_id: adId, creative_id: cid, error: null, updated_at: new Date().toISOString() });
            await log(batchId, `Ad created: ${it.ad_name} → ${it.adset_name} with all sizes but only text 1 and headline 1: Meta refused ${n} texts here. Add the others in Ads Manager (Add text option / Add headline option).`, "warn");
            continue;
          }
          await db.update("batch_items", { id: it.id }, { creative_id: creativeId });
          // Report what Meta actually stored, so a dropped text or size shows up in the log.
          const f: any = await meta.graph(creativeId, { params: { fields: "asset_feed_spec" } }).catch(() => null);
          const af = f?.asset_feed_spec;
          if (af) await log(batchId, `${it.ad_name}: Meta stored ${(af.images?.length || 0) + (af.videos?.length || 0)} media, ${af.bodies?.length || 0} texts, ${af.titles?.length || 0} headlines, ${af.asset_customization_rules?.length || 0} placement rules`);
        }
        const adId = await launchAd(cfg, { name: it.ad_name, adset_id: it.adset_id, creative: { creative_id: creativeId } });
        await db.update("batch_items", { id: it.id }, { status: "done", ad_id: adId, error: null, updated_at: new Date().toISOString() });
        await log(batchId, `Ad created: ${it.ad_name} → ${it.adset_name}`);
      } catch (e: any) {
        const msg = /Instagram Account Is Missing/i.test(e.message)
          ? `${e.message} Fix: choose an Instagram account for this client (Clients → Edit), then Retry.`
          : e.message;
        await db.update("batch_items", { id: it.id }, { status: "error", error: msg, updated_at: new Date().toISOString() });
        await log(batchId, `Ad failed: ${it.ad_name} – ${e.message}`, "error");
      }
    }

    // Finished?
    const after = await db.list("batch_items", { eq: { batch_id: batchId } });
    if (after.every((i) => i.status !== "pending")) {
      const errors = after.filter((i) => i.status === "error").length;
      const status = errors === 0 ? "done" : errors === after.length ? "failed" : "partial";
      await db.update("batches", { id: batchId }, { status, finished_at: new Date().toISOString() });
      await log(batchId, `Launch finished: ${after.length - errors} created, ${errors} failed`, errors ? "warn" : "info");
    }
  } finally {
    await db.update("batches", { id: batchId }, { lock_until: null });
  }
  const p = await progressOf(batchId);
  return { ...p, waiting: waiting || p.assets.processing > 0 };
}

// Create the ad. With a go-live time the ad is created ON (Active) and scheduled to start then,
// like "Schedule" in Ads Manager. If Meta can't schedule it, it is created Paused and the
// scheduler switches it on at the go-live time.
async function launchAd(cfg: BatchConfig, params: Record<string, any>) {
  if (!cfg.goLiveAt || new Date(cfg.goLiveAt).getTime() <= Date.now()) {
    return meta.createAd(cfg.adAccountId, { ...params, status: cfg.goLiveAt ? "ACTIVE" : cfg.status });
  }
  return meta.createScheduledAd(cfg.adAccountId, params, cfg.goLiveAt);
}

// Activate ads of batches whose go-live time has passed.
export async function goLiveDue() {
  const batches = await db.list("batches", { eq: { went_live: false } });
  const now = Date.now();
  let count = 0;
  for (const b of batches) {
    const at = b.config?.goLiveAt;
    if (!at || new Date(at).getTime() > now || !["done", "partial"].includes(b.status)) continue;
    const items = await db.list("batch_items", { eq: { batch_id: b.id, status: "done" } });
    for (const it of items) {
      try { await meta.setStatus(it.ad_id, "ACTIVE"); count++; }
      catch (e: any) { await log(b.id, `Could not activate ${it.ad_name}: ${e.message}`, "error"); }
    }
    await db.update("batches", { id: b.id }, { went_live: true });
    await log(b.id, `Went live: ${items.length} ads activated`);
  }
  return count;
}
