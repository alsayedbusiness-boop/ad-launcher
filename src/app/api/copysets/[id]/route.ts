import { route } from "@/lib/api";
import { db } from "@/lib/db";
export const DELETE = route(async (_r, ctx: { params: Promise<{ id: string }> }) => { await db.remove("copy_sets", { id: (await ctx.params).id }); });
