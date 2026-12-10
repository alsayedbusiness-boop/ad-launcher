import type { AssetState, BatchConfig, CreativeGroup, Override } from "./types";

// Meta "Advantage+ creative" features. false = OPT_OUT (Meta may not change your ad).
// Meta renames these occasionally; if a launch errors on one, untick "send" for it in the client's settings.
export const ENHANCEMENTS: { key: string; label: string }[] = [
  { key: "text_optimizations", label: "Text improvements" },
  { key: "image_touchups", label: "Visual touch-ups" },
  { key: "image_brightness_and_contrast", label: "Brightness & contrast" },
  { key: "image_templates", label: "Add overlays / templates" },
  { key: "image_uncrop", label: "Expand image" },
  { key: "image_animation", label: "Image animation" },
  { key: "adapt_to_placement", label: "Adapt to placement" },
  { key: "video_auto_crop", label: "Video auto-crop" },
  { key: "add_text_overlay", label: "Add text overlay" },
  { key: "enhance_cta", label: "Enhance CTA" },
  { key: "description_automation", label: "Auto descriptions" },
  { key: "inline_comment", label: "Relevant comments" },
  { key: "site_extensions", label: "Site links" },
  { key: "product_extensions", label: "Show products" },
  { key: "reveal_details_over_time", label: "Reveal details over time" },
];

export const CTAS = [
  "SHOP_NOW", "LEARN_MORE", "SIGN_UP", "ORDER_NOW", "GET_OFFER", "BUY_NOW", "SUBSCRIBE", "DOWNLOAD",
  "BOOK_TRAVEL", "CONTACT_US", "APPLY_NOW", "GET_QUOTE", "WATCH_MORE", "SEE_MENU", "NO_BUTTON",
];

// Placement groups for size-specific media. Every placement is in exactly ONE group:
// Meta refuses an ad when two rules cover the same placement ("Invalid Target Rule Count").
// Same split as Ads Manager: feeds (1:1 / 4:5), stories & reels (9:16), right column & search (1:1).
type Positions = Record<string, string[]>;
const STORY_POS: Positions = {
  facebook_positions: ["story", "facebook_reels"],
  instagram_positions: ["story", "reels", "profile_reels"],
  messenger_positions: ["story"],
  audience_network_positions: ["classic", "rewarded_video"],
};
const FEED_POS: Positions = {
  facebook_positions: ["feed", "profile_feed", "marketplace", "video_feeds", "instream_video", "facebook_reels_overlay", "notification"],
  instagram_positions: ["stream", "explore", "explore_home", "profile_feed"],
  messenger_positions: ["messenger_home"],
  threads_positions: ["threads_stream"],
};
const SMALL_POS: Positions = {
  facebook_positions: ["right_hand_column", "search"],
  instagram_positions: ["ig_search"],
};
const PLATFORM: Record<string, string> = {
  facebook_positions: "facebook", instagram_positions: "instagram", messenger_positions: "messenger",
  audience_network_positions: "audience_network", threads_positions: "threads",
};
function merge(...groups: Positions[]): Positions {
  const out: Positions = {};
  for (const g of groups) for (const [k, v] of Object.entries(g)) out[k] = [...(out[k] || []), ...v];
  return out;
}
function toSpec(pos: Positions) {
  return { publisher_platforms: Object.keys(pos).map((k) => PLATFORM[k]), ...pos };
}

// Meta needs a full URL: "www.site.nl" becomes "https://www.site.nl".
export const withScheme = (u: string) => (u && !/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? `https://${u.replace(/^\/+/, "")}` : u);

export function effectiveCopy(cfg: BatchConfig, ov?: Override) {
  const clean = (a?: string[]) => (a || []).map((s) => s.trim()).filter(Boolean);
  return {
    bodies: clean(ov?.bodies?.length ? ov.bodies : cfg.copy.bodies),
    titles: clean(ov?.titles?.length ? ov.titles : cfg.copy.titles),
    descriptions: clean(cfg.copy.descriptions),
    link: withScheme((ov?.link || cfg.copy.link || "").trim()),
    cta: ov?.cta || cfg.copy.cta || "LEARN_MORE",
  };
}

// Number of text options (primary texts / headlines / descriptions) an ad carries.
// All sizes and all texts go into ONE ad. Only if Meta refuses that combination
// does the engine fall back to one ad per text (see engine.ts).
export function textVariants(cfg: BatchConfig, group: CreativeGroup) {
  const c = effectiveCopy(cfg, cfg.overrides?.[group.key]);
  return Math.max(1, c.bodies.length, c.titles.length, c.descriptions.length);
}
export const variantKey = (groupKey: string, v: number) => `${groupKey}~v${v}`;
export function parseItemKey(key: string) {
  const [g, v] = key.split("~v");
  return { groupKey: g, variant: v === undefined ? undefined : Number(v) };
}

function featureSpec(cfg: BatchConfig) {
  if (!cfg.sendEnhancements) return undefined;
  const spec: Record<string, { enroll_status: string }> = {};
  for (const { key } of ENHANCEMENTS) spec[key] = { enroll_status: cfg.enhancements?.[key] ? "OPT_IN" : "OPT_OUT" };
  return { creative_features_spec: spec };
}

function identity(cfg: BatchConfig) {
  return { page_id: cfg.pageId, ...(cfg.igUserId ? { instagram_user_id: cfg.igUserId } : {}) };
}

type Media = { kind: "image" | "video"; ratio: string; asset: AssetState; thumbHash?: string };

// Build the adcreative POST params for one creative group.
export function buildCreativeSpec(
  cfg: BatchConfig,
  group: CreativeGroup,
  assets: Record<string, AssetState>,
  adName: string,
  urlTags?: string,
  variant?: number,
  // "placement": Meta's placement customisation (one text per placement rule).
  // "flex": placement media rules + several text options in one ad (what Ads Manager does).
  mode: "placement" | "flex" = "flex",
  linkLabels = false,
  // Also give the link (and first text) in object_story_spec.link_data, which some
  // multi-text layouts require ("The link field is required").
  linkData = false,
): Record<string, any> {
  const ov = cfg.overrides?.[group.key];
  const c = effectiveCopy(cfg, ov);
  // A specific text variant was asked for (fallback: one ad per text).
  if (variant !== undefined) {
    const v = variant ?? 0;
    const pick = (a: string[]) => (a.length ? [a[v % a.length]] : a);
    c.bodies = pick(c.bodies); c.titles = pick(c.titles); c.descriptions = pick(c.descriptions);
  }
  if (!c.link) throw new Error("A website link is required");
  if (!c.bodies.length) throw new Error("Add at least one primary text");
  const media: Media[] = group.files.map((f) => ({
    kind: f.mimeType.startsWith("video") ? "video" : "image",
    ratio: f.ratio,
    asset: assets[f.id],
    thumbHash: group.thumbnailFileId ? assets[group.thumbnailFileId]?.hash : undefined,
  }));
  for (const m of media) if (m.asset?.status !== "ready") throw new Error(`Media not ready: ${m.asset?.name}`);
  const cta = c.cta === "NO_BUTTON" ? undefined : { type: c.cta, value: { link: c.link } };
  const common: Record<string, any> = {
    name: adName,
    degrees_of_freedom_spec: featureSpec(cfg),
    contextual_multi_ads: { enroll_status: cfg.multiAdvertiser ? "OPT_IN" : "OPT_OUT" },
    ...(urlTags ? { url_tags: urlTags } : {}),
  };
  const simple = media.length === 1 && c.bodies.length === 1 && c.titles.length <= 1 && c.descriptions.length <= 1;

  if (simple) {
    const m = media[0];
    if (m.kind === "image") {
      return {
        ...common,
        object_story_spec: {
          ...identity(cfg),
          link_data: {
            image_hash: m.asset.hash,
            link: c.link,
            message: c.bodies[0],
            ...(c.titles[0] ? { name: c.titles[0] } : {}),
            ...(c.descriptions[0] ? { description: c.descriptions[0] } : {}),
            ...(cfg.copy.displayLink ? { caption: cfg.copy.displayLink } : {}),
            ...(cta ? { call_to_action: cta } : {}),
          },
        },
      };
    }
    return {
      ...common,
      object_story_spec: {
        ...identity(cfg),
        video_data: {
          video_id: m.asset.videoId,
          ...(m.thumbHash ? { image_hash: m.thumbHash } : { image_url: m.asset.thumbUrl }),
          message: c.bodies[0],
          ...(c.titles[0] ? { title: c.titles[0] } : {}),
          ...(c.descriptions[0] ? { link_description: c.descriptions[0] } : {}),
          call_to_action: cta || { type: "LEARN_MORE", value: { link: c.link } },
        },
      },
    };
  }

  // Asset feed: several texts and/or placement-specific media.
  const placement = media.length > 1;
  const label = (i: number) => `m${i}`;
  const images = media.flatMap((m, i) => (m.kind === "image" ? [{ hash: m.asset.hash, ...(placement ? { adlabels: [{ name: label(i) }] } : {}) }] : []));
  const videos = media.flatMap((m, i) =>
    m.kind === "video"
      ? [{
          video_id: m.asset.videoId,
          ...(m.thumbHash ? { thumbnail_hash: m.thumbHash } : { thumbnail_url: m.asset.thumbUrl }),
          ...(placement ? { adlabels: [{ name: label(i) }] } : {}),
        }]
      : [],
  );
  const kinds = new Set(media.map((m) => m.kind));
  const multiText = c.bodies.length > 1 || c.titles.length > 1 || c.descriptions.length > 1;
  const spec: Record<string, any> = {
    ...(images.length ? { images } : {}),
    ...(videos.length ? { videos } : {}),
    bodies: c.bodies.map((text) => ({ text })),
    ...(c.titles.length ? { titles: c.titles.map((text) => ({ text })) } : {}),
    ...(c.descriptions.length ? { descriptions: c.descriptions.map((text) => ({ text })) } : {}),
    link_urls: [{ website_url: c.link, ...(cfg.copy.displayLink ? { display_url: cfg.copy.displayLink } : {}), ...(placement && linkLabels ? { adlabels: [{ name: "link" }] } : {}) }],
    call_to_action_types: [cta ? c.cta : "LEARN_MORE"],
    ad_formats: kinds.size > 1 ? ["AUTOMATIC_FORMAT"] : kinds.has("video") ? ["SINGLE_VIDEO"] : ["SINGLE_IMAGE"],
    optimization_type: placement && (mode === "placement" || !multiText) ? "PLACEMENT" : "DEGREES_OF_FREEDOM",
  };
  if (placement) {
    const idx = (r: string) => media.findIndex((m) => m.ratio === r);
    const story = idx("9x16");
    const sq = idx("1x1");
    const feed = [idx("4x5"), sq, idx("16x9"), story].find((i) => i >= 0) ?? 0;
    const lbl = (i: number) => (media[i].kind === "image" ? { image_label: { name: label(i) } } : { video_label: { name: label(i) } });
    // Right column & search get the square version when the feed uses another size.
    const small = sq >= 0 && sq !== feed ? sq : -1;
    const groups: [Positions, number][] = [];
    if (story >= 0 && story !== feed) groups.push([STORY_POS, story]);
    if (small >= 0) groups.push([SMALL_POS, small]);
    const feedPos = merge(FEED_POS, ...(story >= 0 && story !== feed ? [] : [STORY_POS]), ...(small >= 0 ? [] : [SMALL_POS]));
    groups.splice(groups.length && story >= 0 && story !== feed ? 1 : 0, 0, [feedPos, feed]);
    const rules: any[] = groups.map(([pos, i]) => ({ customization_spec: toSpec(pos), ...lbl(i) }));
    spec.asset_customization_rules = rules.map((r, i) => ({ ...r, ...(linkLabels ? { link_url_label: { name: "link" } } : {}), priority: i + 1 }));
  }
  const story: Record<string, any> = { ...identity(cfg) };
  if (linkData) {
    story.link_data = {
      link: c.link,
      message: c.bodies[0],
      ...(c.titles[0] ? { name: c.titles[0] } : {}),
      ...(c.descriptions[0] ? { description: c.descriptions[0] } : {}),
      ...(cfg.copy.displayLink ? { caption: cfg.copy.displayLink } : {}),
      ...(cta ? { call_to_action: cta } : {}),
    };
  }
  return { ...common, object_story_spec: story, asset_feed_spec: spec };
}

// Creative for an existing post (keeps likes, comments & shares).
export function buildPostCreativeSpec(cfg: BatchConfig, objectStoryId: string, adName: string, urlTags?: string) {
  return {
    name: adName,
    object_story_id: objectStoryId,
    contextual_multi_ads: { enroll_status: cfg.multiAdvertiser ? "OPT_IN" : "OPT_OUT" },
    degrees_of_freedom_spec: featureSpec(cfg),
    ...(urlTags ? { url_tags: urlTags } : {}),
  };
}
