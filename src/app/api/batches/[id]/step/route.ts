import { route } from "@/lib/api";
import { stepBatch } from "@/lib/engine";
export const maxDuration = 60;
export const POST = route(async (_r, ctx: { params: Promise<{ id: string }> }) => stepBatch((await ctx.params).id, 40_000));
