import type { CreativeGroup, MediaFile, Ratio } from "./types";

const TAG = /[_\-\s.]?(9x16|9-16|916|4x5|4-5|45|1x1|1-1|11|16x9|16-9|169|story|stories|reel|reels|feed|square|vertical)$/i;

export function ratioFrom(name: string, w?: number, h?: number): Ratio {
  const base = name.replace(/\.[^.]+$/, "").toLowerCase();
  const m = base.match(TAG)?.[1];
  if (m) {
    if (/^(9x16|9-16|916|story|stories|reel|reels|vertical)$/.test(m)) return "9x16";
    if (/^(4x5|4-5|45|feed)$/.test(m)) return "4x5";
    if (/^(1x1|1-1|11|square)$/.test(m)) return "1x1";
    if (/^(16x9|16-9|169)$/.test(m)) return "16x9";
  }
  if (w && h) {
    const r = w / h;
    if (r < 0.65) return "9x16";
    if (r < 0.9) return "4x5";
    if (r < 1.15) return "1x1";
    if (r > 1.6) return "16x9";
  }
  return "other";
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(TAG, "").replace(/[_\-\s.]+$/, "");
}

// Group files that share a base name (e.g. hook_9x16.mp4 + hook_4x5.mp4) into one ad.
export function groupFiles(files: MediaFile[], autoGroup = true): CreativeGroup[] {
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
