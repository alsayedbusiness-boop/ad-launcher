import { route } from "@/lib/api";
import { db } from "@/lib/db";
type C = { params: Promise<{ id: string }> };
export const PATCH = route(async (req, ctx: C) => {
  const b = await req.json();
  const patch: any = {};
  for (const k of ["name", "config", "enabled"]) if (k in b) patch[k] = b[k];
  return { data: (await db.update("rules", { id: (await ctx.params).id }, patch))[0] };
});
export const DELETE = route(async (_r, ctx: C) => { await db.remove("rules", { id: (await ctx.params).id }); });
