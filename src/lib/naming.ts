// Naming convention tokens, e.g. "{client}_{filename}_{type}_{ratio}_{date}"
export const NAMING_TOKENS: { token: string; help: string }[] = [
  { token: "{filename}", help: "Creative base name (without ratio tag/extension)" },
  { token: "{date}", help: "Launch date YYYY-MM-DD" },
  { token: "{client}", help: "Client name" },
  { token: "{adset}", help: "Ad set name" },
  { token: "{campaign}", help: "Campaign name" },
  { token: "{type}", help: "video / image / post" },
  { token: "{ratio}", help: "Placements in the ad, e.g. 9x16+4x5" },
  { token: "{n}", help: "Running number in the batch" },
  { token: "{batch}", help: "Batch name" },
];

export function slug(s: string) {
  return (s || "").trim().replace(/\s+/g, "-").replace(/[^\w\-+.]/g, "");
}

export function applyTemplate(tpl: string, vars: Record<string, string | number | undefined>) {
  const out = (tpl || "{filename}").replace(/\{(\w+)\}/g, (_, k) => {
    const v = vars[k];
    return v === undefined || v === "" ? "" : String(v);
  });
  return out.replace(/_{2,}/g, "_").replace(/^_+|_+$/g, "") || "ad";
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

// UTM strings may use the same tokens; Meta also supports its own dynamic params like {{ad.name}}.
export function applyUtm(tpl: string | undefined, vars: Record<string, string | number | undefined>) {
  if (!tpl) return undefined;
  return tpl.replace(/(?<!\{)\{(\w+)\}(?!\})/g, (m, k) => (k in vars ? encodeURIComponent(String(vars[k] ?? "")) : m));
}
