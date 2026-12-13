// Report metrics: shared by the server (computing) and the browser (columns, formatting).
// Every metric is derived from additive raw sums, so ads can be grouped and periods compared.

export type Raw = {
  spend: number; impressions: number; reach: number; clicks: number; linkClicks: number;
  results: number; revenue: number; addToCart: number; checkouts: number; landingViews: number;
  videoViews: number; thruplays: number; p25: number; p50: number; p75: number; p100: number;
};
export const RAW_KEYS: (keyof Raw)[] = ["spend", "impressions", "reach", "clicks", "linkClicks", "results", "revenue", "addToCart", "checkouts", "landingViews", "videoViews", "thruplays", "p25", "p50", "p75", "p100"];
export const emptyRaw = (): Raw => Object.fromEntries(RAW_KEYS.map((k) => [k, 0])) as Raw;
export function addRaw(a: Raw, b: Raw): Raw {
  const o = emptyRaw();
  for (const k of RAW_KEYS) o[k] = (a[k] || 0) + (b[k] || 0);
  return o;
}

export type Fmt = "money" | "num" | "pct" | "ratio" | "dec";
export type Metric = { key: string; label: string; group: string; fmt: Fmt; good?: "high" | "low"; help?: string; calc: (r: Raw) => number };
const d = (a: number, b: number) => (b ? a / b : 0);

export const METRICS: Metric[] = [
  { key: "spend", label: "Spend", group: "Performance", fmt: "money", calc: (r) => r.spend },
  { key: "roas", label: "ROAS", group: "Performance", fmt: "ratio", good: "high", help: "Purchase value ÷ spend", calc: (r) => d(r.revenue, r.spend) },
  { key: "results", label: "Purchases", group: "Performance", fmt: "num", good: "high", help: "The client's result event", calc: (r) => r.results },
  { key: "cpa", label: "CPA", group: "Performance", fmt: "money", good: "low", help: "Spend ÷ purchases", calc: (r) => d(r.spend, r.results) },
  { key: "revenue", label: "Purchase value", group: "Performance", fmt: "money", good: "high", calc: (r) => r.revenue },
  { key: "aov", label: "AOV", group: "Performance", fmt: "money", good: "high", help: "Purchase value ÷ purchases", calc: (r) => d(r.revenue, r.results) },
  { key: "impressions", label: "Impressions", group: "Delivery", fmt: "num", calc: (r) => r.impressions },
  { key: "reach", label: "Reach", group: "Delivery", fmt: "num", help: "Summed over ads, so people may be counted twice", calc: (r) => r.reach },
  { key: "frequency", label: "Frequency", group: "Delivery", fmt: "dec", calc: (r) => d(r.impressions, r.reach) },
  { key: "cpm", label: "CPM", group: "Delivery", fmt: "money", good: "low", calc: (r) => d(r.spend, r.impressions) * 1000 },
  { key: "clicks", label: "Clicks (all)", group: "Clicks", fmt: "num", calc: (r) => r.clicks },
  { key: "ctr", label: "CTR (all)", group: "Clicks", fmt: "pct", good: "high", calc: (r) => d(r.clicks, r.impressions) * 100 },
  { key: "cpc", label: "CPC (all)", group: "Clicks", fmt: "money", good: "low", calc: (r) => d(r.spend, r.clicks) },
  { key: "linkClicks", label: "Link clicks", group: "Clicks", fmt: "num", calc: (r) => r.linkClicks },
  { key: "ctrLink", label: "CTR (link click)", group: "Clicks", fmt: "pct", good: "high", calc: (r) => d(r.linkClicks, r.impressions) * 100 },
  { key: "cpcLink", label: "CPC (link click)", group: "Clicks", fmt: "money", good: "low", calc: (r) => d(r.spend, r.linkClicks) },
  { key: "landingViews", label: "Landing page views", group: "Funnel", fmt: "num", calc: (r) => r.landingViews },
  { key: "addToCart", label: "Adds to cart", group: "Funnel", fmt: "num", calc: (r) => r.addToCart },
  { key: "costPerAtc", label: "Cost per add to cart", group: "Funnel", fmt: "money", good: "low", calc: (r) => d(r.spend, r.addToCart) },
  { key: "checkouts", label: "Checkouts initiated", group: "Funnel", fmt: "num", calc: (r) => r.checkouts },
  { key: "atcRate", label: "Add to cart rate", group: "Funnel", fmt: "pct", good: "high", help: "Adds to cart ÷ link clicks", calc: (r) => d(r.addToCart, r.linkClicks) * 100 },
  { key: "convRate", label: "Conversion rate", group: "Funnel", fmt: "pct", good: "high", help: "Purchases ÷ link clicks", calc: (r) => d(r.results, r.linkClicks) * 100 },
  { key: "hookRate", label: "Thumbstop (hook rate)", group: "Video", fmt: "pct", good: "high", help: "3-second views ÷ impressions", calc: (r) => d(r.videoViews, r.impressions) * 100 },
  { key: "holdRate", label: "Hold rate", group: "Video", fmt: "pct", good: "high", help: "ThruPlays ÷ impressions", calc: (r) => d(r.thruplays, r.impressions) * 100 },
  { key: "p25", label: "Watched 25%", group: "Video", fmt: "pct", good: "high", help: "Share of 3-second viewers", calc: (r) => d(r.p25, r.videoViews) * 100 },
  { key: "p50", label: "Watched 50%", group: "Video", fmt: "pct", good: "high", calc: (r) => d(r.p50, r.videoViews) * 100 },
  { key: "p75", label: "Watched 75%", group: "Video", fmt: "pct", good: "high", calc: (r) => d(r.p75, r.videoViews) * 100 },
  { key: "p100", label: "Watched 100%", group: "Video", fmt: "pct", good: "high", calc: (r) => d(r.p100, r.videoViews) * 100 },
];
export const METRIC = Object.fromEntries(METRICS.map((m) => [m.key, m])) as Record<string, Metric>;
export const METRIC_GROUPS = [...new Set(METRICS.map((m) => m.group))];

export function derive(r: Raw): Record<string, number> {
  return Object.fromEntries(METRICS.map((m) => [m.key, m.calc(r)]));
}

export function fmtMetric(key: string, v: number | undefined, cur = "") {
  const m = METRIC[key];
  if (v === undefined || v === null || Number.isNaN(v)) return "N/A";
  if (!v && m?.fmt !== "num" && key !== "spend") return "N/A";
  const n = (x: number, dd: number) => x.toLocaleString(undefined, { minimumFractionDigits: dd, maximumFractionDigits: dd });
  switch (m?.fmt) {
    case "money": return `${cur === "EUR" ? "€" : cur === "USD" ? "$" : cur === "GBP" ? "£" : cur ? cur + " " : ""}${n(v, 2)}`;
    case "pct": return `${n(v, 2)}%`;
    case "ratio": return n(v, 2);
    case "dec": return n(v, 2);
    default: return n(v, 0);
  }
}

export const DEFAULT_COLUMNS = ["spend", "roas", "cpa", "revenue", "aov", "cpc", "cpcLink", "cpm", "hookRate", "holdRate"];
export const DEFAULT_TILES = ["spend", "roas", "cpa", "revenue", "aov", "cpc", "cpcLink", "cpm"];
