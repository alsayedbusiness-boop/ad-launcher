import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { randomToken } from "@/lib/crypto";

type C = { params: Promise<{ id: string }> };
export const POST = route(async (_r, ctx: C) => {
  const id = (await ctx.params).id;
  const b = await db.get("batches", { id });
  const token = b?.share_token || randomToken(18);
  await db.update("batches", { id }, { share_token: token });
  return { token };
});
export const DELETE = route(async (_r, ctx: C) => { await db.update("batches", { id: (await ctx.params).id }, { share_token: null }); });
