import { route } from "@/lib/api";
import { env } from "@/lib/env";
import { getMemory, imageBlock, scoreCreative } from "@/lib/ai";
import { thumbnail } from "@/lib/drive";

export const maxDuration = 300;

// Pre-launch score for a creative from Drive, against what the client's memory says wins and loses.
export const POST = route(async (req) => {
  const b = await req.json();
  if (!b.client) throw new Error("Choose a client first");
  const ids: string[] = (b.fileIds || []).slice(0, 3);
  const images = (await Promise.all(ids.map(async (id) => imageBlock(await thumbnail(id, 1000).catch(() => null))))).filter((x) => !!x);
  if (!images.length && !env.demo) throw new Error("Could not load a preview of this creative from Drive.");
  const clean = (l: any) => (Array.isArray(l) ? l.map(String).map((s) => s.trim()).filter(Boolean) : []);
  return scoreCreative({ mem: await getMemory(b.client), name: String(b.name || "creative"), images, isVideo: !!b.isVideo, bodies: clean(b.bodies), titles: clean(b.titles) });
});
