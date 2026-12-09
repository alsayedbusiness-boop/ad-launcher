import { route } from "@/lib/api";
import { thumbnail } from "@/lib/drive";
export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => thumbnail((await ctx.params).id));
