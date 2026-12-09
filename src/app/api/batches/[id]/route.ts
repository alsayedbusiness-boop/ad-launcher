import { route } from "@/lib/api";
import { db } from "@/lib/db";

type C = { params: Promise<{ id: string }> };
export const GET = route(async (_r, ctx: C) => {
  const id = (await ctx.params).id;
  const batch = await db.get("batches", { id });
  if (!batch) throw new Error("Batch not found");
  const items = await db.list("batch_items", { eq: { batch_id: id }, order: { col: "idx" } });
  const logs = await db.list("logs", { eq: { batch_id: id }, order: { col: "id" } });
  return { data: batch, items, logs };
});

export const PATCH = route(async (req, ctx: C) => {
  const id = (await ctx.params).id;
  const b = await req.json();
  const cur = await db.get("batches", { id });
  if (!cur) throw new Error("Batch not found");
  const patch: any = { updated_at: new Date().toISOString() };
  for (const k of ["name", "config", "client_id"]) if (k in b) patch[k] = b[k];
  if ("scheduled_at" in b) {
    if (!["draft", "scheduled"].includes(cur.status)) throw new Error("Only drafts can be scheduled");
    patch.scheduled_at = b.scheduled_at;
    patch.status = b.scheduled_at ? "scheduled" : "draft";
  } else if ("config" in b && !["draft", "scheduled"].includes(cur.status)) {
    throw new Error("This batch was already launched. Duplicate it to make changes.");
  }
  return { data: (await db.update("batches", { id }, patch))[0] };
});

export const DELETE = route(async (_r, ctx: C) => {
  const id = (await ctx.params).id;
  await db.remove("batch_items", { batch_id: id });
  await db.remove("logs", { batch_id: id });
  await db.remove("batches", { id });
});
