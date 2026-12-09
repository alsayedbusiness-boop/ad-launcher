import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { effectiveCopy } from "@/lib/creative";
import { itemNames } from "@/lib/engine";

// Public, read-only batch preview for client approval. Exposes only what the client needs to see.
export const GET = route(async (_r, ctx: { params: Promise<{ token: string }> }) => {
  const token = (await ctx.params).token;
  const rows = await db.list("batches", { eq: { share_token: token }, limit: 1 });
  const b = rows[0];
  if (!b || !token) throw new Error("This preview link is no longer valid");
  const cfg = b.config;
  const client = b.client_id ? await db.get("clients", { id: b.client_id }) : null;
  const names = itemNames(cfg, b.name);
  return {
    name: b.name,
    client: client?.name || cfg.clientName || "",
    page: client?.page_name || "",
    ig: client?.ig_username || "",
    adsets: cfg.adsets?.map((a: any) => a.name) || [],
    ads: cfg.groups.map((g: any) => ({
      key: g.key,
      name: names.find((n) => n.group_key === g.key || n.group_key.startsWith(`${g.key}~v`))?.ad_name || g.baseName,
      files: g.files.map((f: any) => ({ id: f.id, ratio: f.ratio, video: f.mimeType.startsWith("video") })),
      copy: effectiveCopy(cfg, cfg.overrides?.[g.key]),
    })),
  };
}, { public: true });
