import { route } from "@/lib/api";
import { db } from "@/lib/db";
export const POST = route(async (_r, ctx: { params: Promise<{ id: string }> }) => {
  const b = await db.get("batches", { id: (await ctx.params).id });
  if (!b) throw new Error("Batch not found");
  const row = await db.insert("batches", { name: `${b.name} (copy)`, client_id: b.client_id, config: { ...b.config, goLiveAt: null }, status: "draft" });
  return { data: row[0] };
});
