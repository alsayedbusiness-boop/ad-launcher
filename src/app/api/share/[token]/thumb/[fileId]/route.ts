import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { thumbnail } from "@/lib/drive";

export const GET = route(async (_r, ctx: { params: Promise<{ token: string; fileId: string }> }) => {
  const { token, fileId } = await ctx.params;
  const b = (await db.list("batches", { eq: { share_token: token }, limit: 1 }))[0];
  const allowed = b?.config?.groups?.some((g: any) => g.files.some((f: any) => f.id === fileId));
  if (!token || !allowed) return new Response(null, { status: 404 });
  return thumbnail(fileId, 800);
}, { public: true });
