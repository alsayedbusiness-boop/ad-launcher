import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { pickClient as pick } from "@/lib/clients";

type C = { params: Promise<{ id: string }> };
export const GET = route(async (_r, ctx: C) => ({ data: await db.get("clients", { id: (await ctx.params).id }) }));
export const PATCH = route(async (req, ctx: C) => ({ data: (await db.update("clients", { id: (await ctx.params).id }, pick(await req.json())))[0] }));
export const DELETE = route(async (_r, ctx: C) => { await db.remove("clients", { id: (await ctx.params).id }); });
