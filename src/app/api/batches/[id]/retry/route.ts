import { route } from "@/lib/api";
import { retryItems, stepBatch } from "@/lib/engine";
export const maxDuration = 60;
// Body: { itemIds?: string[] } – leave out to retry every failed ad.
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const id = (await ctx.params).id;
  const b = await req.json().catch(() => ({}));
  await retryItems(id, Array.isArray(b.itemIds) ? b.itemIds : undefined);
  return stepBatch(id, 25_000);
});
