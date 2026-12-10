import { route, qs } from "@/lib/api";
import { env } from "@/lib/env";
import { analyzeCreative, getMemory, imageBlock, saveMemory, type Verdict } from "@/lib/ai";
import { creativeContext } from "@/lib/insights";

export const maxDuration = 300;

const KEYS = ["spend", "roas", "cpa", "results", "revenue", "ctrLink", "cpcLink", "cpm", "convRate", "atcRate", "frequency", "hookRate", "holdRate", "p25", "p50", "p75", "p100"];
const pickMetrics = (r: Record<string, any>, video: boolean) =>
  Object.fromEntries(KEYS.filter((k) => video || !["hookRate", "holdRate", "p25", "p50", "p75", "p100"].includes(k)).filter((k) => typeof r?.[k] === "number").map((k) => [k, r[k]]));

// Analyse one creative from the report and remember it for the client.
export const POST = route(async (req) => {
  const b = await req.json();
  const row = b.row || {};
  if (!b.client || !row.name || !row.id) throw new Error("Missing creative");
  const video = row.kind === "video" || row.kind === "mixed";
  const ctx = await creativeContext(row.id, row.videoId);
  const urls = video ? (ctx.frames.length ? ctx.frames : [row.thumb]) : [row.image || row.thumb];
  const images = (await Promise.all(urls.filter(Boolean).map((u: string) => imageBlock(u)))).filter((x) => !!x);
  if (!images.length && !env.demo) throw new Error("Could not load the creative's image from Meta.");
  const mem = await getMemory(b.client);
  const verdict: Verdict = ["winner", "loser", "average"].includes(b.verdict) ? b.verdict : "average";
  const metrics = pickMetrics(row, video);
  const analysis = await analyzeCreative({
    mem, name: row.name, kind: row.kind, verdict, images, copy: ctx, metrics,
    average: pickMetrics(b.average || {}, video), currency: b.currency, period: b.period,
  });
  const fresh = await getMemory(b.client); // re-read: other analyses may have finished meanwhile
  fresh.items[row.name] = { ...analysis, name: row.name, verdict, kind: row.kind, thumb: row.thumb || row.image, metrics, period: b.period, at: new Date().toISOString() };
  await saveMemory(b.client, fresh);
  return fresh.items[row.name];
});

export const DELETE = route(async (req) => {
  const p = qs(req);
  const client = p.get("client") || "", name = p.get("name") || "";
  const mem = await getMemory(client);
  delete mem.items[name];
  await saveMemory(client, mem);
  return { ok: true };
});
