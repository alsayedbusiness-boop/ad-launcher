// Which version of a creative Meta shows in each placement, and whether that is the right shape.
// Mirrors the placement rules in creative.ts (Stories/Reels → 9:16, Feed → 4:5 / 1:1 / 16:9, rest → 1:1 first).
export type PlacementCheck = { key: string; label: string; ideal: string; uses: string; ok: boolean; note: string };

const pretty = (r: string) => (r === "other" ? "unknown ratio" : r.replace("x", ":"));

export function placementChecks(ratios: string[]): PlacementCheck[] {
  const has = (r: string) => ratios.includes(r);
  const first = (...rs: string[]) => rs.find(has) || ratios[0] || "";

  const feedUses = ratios.length > 1 ? first("4x5", "1x1", "16x9", "9x16") : ratios[0] || "";
  const storyUses = ratios.length > 1 ? (has("9x16") ? "9x16" : feedUses) : ratios[0] || "";
  const otherUses = ratios.length > 1 ? first("1x1", "4x5", "16x9", "9x16") : ratios[0] || "";

  const feedOk = ["4x5", "1x1"].includes(feedUses);
  const storyOk = storyUses === "9x16";
  const otherOk = ["1x1", "4x5", "16x9"].includes(otherUses);

  return [
    {
      key: "feed", label: "Feed", ideal: "4:5 or 1:1", uses: feedUses, ok: feedOk,
      note: feedOk ? `Shows the ${pretty(feedUses)} version` : feedUses === "9x16" ? "Only 9:16: Meta crops it to 4:5 in feed, so text near the top or bottom can be cut off" : feedUses === "16x9" ? "16:9 is small in feed; add a 4:5 or 1:1" : "Add a 4:5 or 1:1 version",
    },
    {
      key: "story", label: "Stories & Reels", ideal: "9:16", uses: storyUses, ok: storyOk,
      note: storyOk ? "Shows the 9:16 version full screen" : `No 9:16: the ${pretty(storyUses)} version is shown with blurred bars or cropped. Add a 9:16 version`,
    },
    {
      key: "other", label: "Right column, search, Audience Network", ideal: "1:1", uses: otherUses, ok: otherOk,
      note: otherOk ? `Shows the ${pretty(otherUses)} version` : "Only 9:16: Meta crops it heavily here",
    },
  ];
}

// Short summary for a creative: which key placements are missing the right ratio.
export function missingRatios(ratios: string[]) {
  const checks = placementChecks(ratios);
  const out: string[] = [];
  if (!checks[1].ok) out.push("9:16");
  if (!checks[0].ok) out.push("4:5 or 1:1");
  return out;
}
