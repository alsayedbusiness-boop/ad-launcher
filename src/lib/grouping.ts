import type { CreativeGroup, MediaFile, Ratio } from "./types";

// A size word anywhere in the file name, e.g. "Kerst1_9x16", "9x16 - Kerst1", "Kerst1 story v2",
// "Kerst1_1080x1920", "Kerst1 (1-1)". Separated from the rest by _ - space . ( ) or the start/end.
const WORDS = "9x16|9-16|9:16|916|4x5|4-5|4:5|45|1x1|1-1|1:1|11|16x9|16-9|16:9|169|1080x1920|1080x1350|1080x1080|1920x1080|story|stories|reel|reels|feed|square|vertical|vierkant|staand";
const TAG = new RegExp(`(^|[_\\-\\s.()\\[\\]])(${WORDS})(?=$|[_\\-\\s.()\\[\\]])`, "i");
const TAG_ALL = new RegExp(TAG.source, "gi");

function tagRatio(m: string): Ratio | undefined {
  m = m.toLowerCase();
  if (/^(9x16|9-16|9:16|916|1080x1920|story|stories|reel|reels|vertical|staand)$/.test(m)) return "9x16";
  if (/^(4x5|4-5|4:5|45|1080x1350|feed)$/.test(m)) return "4x5";
  if (/^(1x1|1-1|1:1|11|1080x1080|square|vierkant)$/.test(m)) return "1x1";
  if (/^(16x9|16-9|16:9|169|1920x1080)$/.test(m)) return "16x9";
}

export function ratioFrom(name: string, w?: number, h?: number): Ratio {
  if (w && h) {
    const r = w / h;
    if (r < 0.65) return "9x16";
    if (r < 0.9) return "4x5";
    if (r < 1.15) return "1x1";
    if (r > 1.6) return "16x9";
  }
  const base = name.replace(/\.[^.]+$/, "");
  const m = base.match(TAG)?.[2];
  return (m && tagRatio(m)) || "other";
}

export function baseName(name: string) {
  // "file (1).png", "file copy.png", "file-2.png" from downloads/duplicates count as the same creative.
  const b = name.replace(/\.[^.]+$/, "").replace(/(\s*\(\d+\)|\s+(copy|kopie)(\s*\d+)?)+$/i, "").replace(TAG_ALL, "$1").replace(/[_\-\s.()\[\]]{2,}/g, (x) => x[0]).replace(/^[_\-\s.]+|[_\-\s.]+$/g, "");
  return b || name;
}

// Group files that share a base name (e.g. hook_9x16.mp4 + hook_4x5.mp4) into one ad.
export function groupFiles(input: MediaFile[], autoGroup = true): CreativeGroup[] {
  const files = input.map((f) => ({ ...f, ratio: ratioFrom(f.name, f.width, f.height) }));
  if (!autoGroup) return files.map((f) => ({ key: f.id, baseName: baseName(f.name), files: [f] }));
  const map = new Map<string, MediaFile[]>();
  for (const f of files) {
    const b = baseName(f.name).toLowerCase();
    map.set(b, [...(map.get(b) || []), f]);
  }
  const groups: CreativeGroup[] = [];
  for (const [, list] of map) {
    // Only group if each ratio appears once; otherwise keep files separate.
    const ratios = list.map((f) => f.ratio);
    if (list.length > 1 && new Set(ratios).size === ratios.length && !ratios.includes("other")) {
      groups.push({ key: list.map((f) => f.id).join("+"), baseName: baseName(list[0].name), files: list });
    } else {
      for (const f of list) groups.push({ key: f.id, baseName: baseName(f.name), files: [f] });
    }
  }
  return groups;
}
