import { route } from "@/lib/api";
import { prepareBatch, stepBatch } from "@/lib/engine";
export const maxDuration = 60;
export const POST = route(async (_r, ctx: { params: Promise<{ id: string }> }) => {
  const id = (await ctx.params).id;
  await prepareBatch(id);
  return stepBatch(id, 25_000);
});
