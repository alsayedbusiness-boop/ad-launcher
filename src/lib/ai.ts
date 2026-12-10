import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import { env } from "./env";
import { getSetting, setSetting } from "./settings";

// ---------- Schemas (what Claude must return) ----------
export const AnalysisSchema = z.object({
  summary: z.string().describe("One or two sentences: what this creative is and how it performed"),
  format: z.string().describe("e.g. UGC talking head, product demo, static product shot, lifestyle photo, text-on-image, carousel-like collage"),
  hook: z.string().describe("What grabs attention first: the opening seconds of a video or the headline / focal point of an image"),
  angle: z.string().describe("The messaging angle, e.g. problem/solution, social proof, offer, comparison, founder story"),
  tags: z.array(z.string()).describe("Short lowercase element tags that are present, e.g. 'person on camera', 'product in hand', 'price shown', 'discount', 'before/after', 'subtitles', 'text overlay', 'testimonial', 'logo', 'cta in visual', 'lifestyle setting', 'problem stated', 'benefit headline', 'urgency'"),
  why: z.array(z.string()).describe("Reasons it won or lost, each tied to a visible element or copy line and to a metric"),
  keep: z.array(z.string()).describe("Elements worth keeping in the next creatives"),
  iterate: z.array(z.string()).describe("Concrete next variations to test, specific enough to brief a designer or editor"),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

export const PlaybookSchema = z.object({
  summary: z.string().describe("A short paragraph: what works and what does not for this client"),
  winning: z.array(z.object({ pattern: z.string(), evidence: z.string() })),
  losing: z.array(z.object({ pattern: z.string(), evidence: z.string() })),
  checklist: z.array(z.string()).describe("Elements a new creative for this client should have"),
  avoid: z.array(z.string()),
  nextTests: z.array(z.string()).describe("New concepts or iterations to test next"),
});
export type Playbook = z.infer<typeof PlaybookSchema>;

export const ScoreSchema = z.object({
  score: z.number().describe("0 to 100: how likely this creative is to become a winner for this client"),
  verdict: z.enum(["likely winner", "uncertain", "likely loser"]),
  summary: z.string(),
  matchesWinners: z.array(z.string()).describe("Elements it shares with this client's winners"),
  matchesLosers: z.array(z.string()).describe("Elements it shares with this client's losers"),
  missing: z.array(z.string()).describe("Elements from the winners or the checklist that this creative lacks"),
  fixes: z.array(z.string()).describe("Concrete changes that would raise the score before launch"),
});
export type Score = z.infer<typeof ScoreSchema>;

// ---------- Per-client memory ----------
export type Verdict = "winner" | "loser" | "average";
export type StoredAnalysis = Analysis & {
  name: string; verdict: Verdict; kind?: string; thumb?: string; at: string;
  metrics: Record<string, number>; period?: string;
};
export type Memory = { notes: string; items: Record<string, StoredAnalysis>; playbook?: Playbook & { at: string; basedOn: number } };

const memKey = (clientId: string) => `analysis:${clientId}`;
export async function getMemory(clientId: string): Promise<Memory> {
  const m = await getSetting<Memory>(memKey(clientId));
  return { notes: m?.notes || "", items: m?.items || {}, playbook: m?.playbook };
}
export async function saveMemory(clientId: string, m: Memory) {
  await setSetting(memKey(clientId), m);
}

// ---------- Claude ----------
export const MODEL = "claude-opus-5-5";
export const aiReady = () => !!process.env.ANTHROPIC_API_KEY || env.demo;

let _client: Anthropic | null = null;
function client() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Add ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables, then redeploy.");
  return (_client ||= new Anthropic());
}

type Img = { type: "image"; source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/gif" | "image/webp"; data: string } };
const TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;

// Download an image (Meta CDN, Drive thumbnail) and pass it inline, so Claude never needs access to the URL.
export async function imageBlock(src: string | Response | null | undefined): Promise<Img | null> {
  try {
    if (!src) return null;
    const res = typeof src === "string" ? await fetch(src, { cache: "no-store" }) : src;
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") || "").split(";")[0].trim() as (typeof TYPES)[number];
    if (!TYPES.includes(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length || buf.length > 4_500_000) return null;
    return { type: "image", source: { type: "base64", media_type: type, data: buf.toString("base64") } };
  } catch {
    return null;
  }
}

const SYSTEM = `You are a senior performance creative strategist for Meta (Facebook/Instagram) ads, working for a small agency.
You look at real ad creatives (images, or several frames of a video in order), their copy and their real results, and explain in plain language why they win or lose, so the team can iterate.
Rules:
- Ground every claim in something visible in the creative or written in the copy, and in the numbers given. Never invent metrics.
- Compare against the account average that is given. Small spend means a weaker signal: say so when it matters.
- For video: the first frame is the hook. Thumbstop (hook rate) measures the hook; hold rate and watch percentages measure the body; CTR and conversion rate measure the offer and the landing page fit.
- Be specific and practical: "show the price in the first frame" beats "improve the offer".
- Write in the language of the ad copy when it is Dutch, otherwise English. Keep each list item to one sentence.`;

async function ask<T>(schema: z.ZodType<T>, content: Anthropic.Beta.BetaContentBlockParam[], effort: "low" | "medium" | "high" = "medium"): Promise<T> {
  const res = await client().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user", content }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined to analyse this creative.");
  if (res.stop_reason === "max_tokens") throw new Error("The analysis was cut off. Try again.");
  if (!res.parsed_output) throw new Error("Claude returned no usable analysis. Try again.");
  return res.parsed_output as T;
}

const fmtMetrics = (m: Record<string, number>) =>
  Object.entries(m).filter(([, v]) => Number.isFinite(v)).map(([k, v]) => `${k}: ${Math.round(v * 100) / 100}`).join(", ");

const memoryContext = (mem: Memory, skip?: string) => {
  const parts: string[] = [];
  if (mem.notes.trim()) parts.push(`Client notes from the team:\n${mem.notes.trim()}`);
  if (mem.playbook) parts.push(`Current playbook for this client:\n${JSON.stringify({ summary: mem.playbook.summary, winning: mem.playbook.winning, losing: mem.playbook.losing, checklist: mem.playbook.checklist, avoid: mem.playbook.avoid })}`);
  const past = Object.values(mem.items).filter((a) => a.name !== skip).slice(-40);
  if (past.length) parts.push(`Earlier analysed creatives of this client (name | verdict | format | hook | tags | why):\n${past.map((a) => `- ${a.name} | ${a.verdict} | ${a.format} | ${a.hook} | ${a.tags.join(", ")} | ${a.why.slice(0, 2).join(" ")}`).join("\n")}`);
  return parts.join("\n\n");
};

export async function analyzeCreative(o: {
  mem: Memory; name: string; kind?: string; verdict: Verdict; images: Img[]; copy: { bodies: string[]; titles: string[] };
  metrics: Record<string, number>; average: Record<string, number>; currency?: string; period?: string;
}): Promise<Analysis> {
  if (env.demo && !process.env.ANTHROPIC_API_KEY) return mockAnalysis(o.verdict);
  const text = [
    `Creative: "${o.name}" (${o.kind === "video" || o.kind === "mixed" ? `video, ${o.images.length} frame(s) from across the video, the first is the cover` : "image"})`,
    `Verdict from the numbers: ${o.verdict.toUpperCase()} (${o.period || "selected period"}, currency ${o.currency || "?"})`,
    `This creative: ${fmtMetrics(o.metrics)}`,
    `Account average: ${fmtMetrics(o.average)}`,
    `Primary texts:\n${o.copy.bodies.map((b, i) => `${i + 1}. ${b}`).join("\n") || "(none found)"}`,
    `Headlines: ${o.copy.titles.join(" | ") || "(none found)"}`,
    memoryContext(o.mem, o.name),
    `Explain why this creative is a ${o.verdict}, what to keep and how to iterate on it.`,
  ].filter(Boolean).join("\n\n");
  return ask(AnalysisSchema, [...o.images, { type: "text", text }], "medium");
}

export async function buildPlaybook(mem: Memory): Promise<Playbook> {
  const items = Object.values(mem.items);
  if (!items.length) throw new Error("Analyse some creatives first.");
  if (env.demo && !process.env.ANTHROPIC_API_KEY) return mockPlaybook();
  const text = [
    mem.notes.trim() && `Client notes from the team:\n${mem.notes.trim()}`,
    `All analysed creatives of this client:\n${items.map((a) => JSON.stringify({ name: a.name, verdict: a.verdict, metrics: a.metrics, format: a.format, hook: a.hook, angle: a.angle, tags: a.tags, why: a.why, keep: a.keep })).join("\n")}`,
    `Write this client's creative playbook: the patterns that separate winners from losers (with the creatives as evidence), a checklist for new creatives, what to avoid and what to test next.`,
  ].filter(Boolean).join("\n\n");
  return ask(PlaybookSchema, [{ type: "text", text }], "high");
}

export async function scoreCreative(o: { mem: Memory; name: string; images: Img[]; isVideo: boolean; bodies: string[]; titles: string[] }): Promise<Score> {
  if (env.demo && !process.env.ANTHROPIC_API_KEY) return mockScore();
  const text = [
    `New creative, not launched yet: "${o.name}" (${o.isVideo ? "video: only a cover frame per size is shown" : "image"}, ${o.images.length} size(s) shown)`,
    `Primary texts:\n${o.bodies.map((b, i) => `${i + 1}. ${b}`).join("\n") || "(none yet)"}`,
    `Headlines: ${o.titles.join(" | ") || "(none yet)"}`,
    memoryContext(o.mem) || "No history for this client yet: judge on general direct-response best practice and say the score is less certain.",
    `Pre-score this creative against what has worked and failed for this client. List what it shares with winners and losers, what it is missing and what to fix before launch.`,
  ].join("\n\n");
  const s = await ask(ScoreSchema, [...o.images, { type: "text", text }], "medium");
  return { ...s, score: Math.max(0, Math.min(100, Math.round(s.score))) };
}

// ---------- Winner / loser from the numbers ----------
// ROAS when the account tracks purchase value, otherwise cost per result. Needs enough spend to count.
export function classify(row: Record<string, number>, avg: Record<string, number>, minSpend: number): Verdict | null {
  if ((row.spend || 0) < minSpend) return null;
  if (avg.roas > 0) {
    if (row.roas >= avg.roas * 1.2) return "winner";
    if (row.roas <= avg.roas * 0.7) return "loser";
    return "average";
  }
  if (avg.cpa > 0) {
    if (!row.results) return row.spend >= avg.cpa * 1.5 ? "loser" : null;
    if (row.cpa <= avg.cpa * 0.8) return "winner";
    if (row.cpa >= avg.cpa * 1.4) return "loser";
    return "average";
  }
  if (avg.ctrLink > 0) return row.ctrLink >= avg.ctrLink * 1.3 ? "winner" : row.ctrLink <= avg.ctrLink * 0.7 ? "loser" : "average";
  return null;
}

// ---------- Demo answers (DEMO_MODE without a key) ----------
const mockAnalysis = (v: Verdict): Analysis => ({
  summary: `Demo analysis: this creative is a ${v}.`,
  format: "Static product shot", hook: "Product on a bright background with a bold headline", angle: "Benefit-led",
  tags: v === "winner" ? ["product in hand", "price shown", "benefit headline", "social proof"] : ["logo", "lifestyle setting"],
  why: v === "winner" ? ["The price in the visual pre-qualifies clicks: conversion rate is above average.", "Social proof line lifts CTR."] : ["No clear benefit in the first look: CTR is below average.", "The product is small in frame."],
  keep: ["Bright background", "Price in the visual"], iterate: ["Test a 9:16 version with a person holding the product", "Swap the headline for the top review"],
});
const mockPlaybook = (): Playbook => ({
  summary: "Demo playbook: product-forward visuals with price and proof win; mood shots without a benefit lose.",
  winning: [{ pattern: "Price shown in the visual", evidence: "Winners in demo data" }], losing: [{ pattern: "Logo-only lifestyle images", evidence: "Losers in demo data" }],
  checklist: ["Product large in frame", "Benefit headline", "Price or offer visible", "Social proof"], avoid: ["Small product", "No benefit"], nextTests: ["UGC unboxing with price callout"],
});
const mockScore = (): Score => ({
  score: 68, verdict: "uncertain", summary: "Demo score: solid product focus, but no offer or proof.",
  matchesWinners: ["Product large in frame"], matchesLosers: ["No benefit headline"], missing: ["Price or offer visible", "Social proof"], fixes: ["Add the price to the visual", "Add a short review quote"],
});
