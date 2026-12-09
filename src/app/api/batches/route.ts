import { route, qs } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = route(async (req) => {
  const client = qs(req).get("client");
  const rows = await db.list("batches", { ...(client ? { eq: { client_id: client } } : {}), order: { col: "created_at", asc: false }, limit: 200 });
  const ids = rows.map((r) => r.id);
  const items = ids.length ? await db.list("batch_items", { inArr: ["batch_id", ids] }) : [];
  return {
    data: rows.map(({ assets, ...b }) => {
      const its = items.filter((i) => i.batch_id === b.id);
      return { ...b, counts: { total: its.length || (b.config?.adsets?.length || 0) * ((b.config?.groups?.length || 0) + (b.config?.posts?.length || 0)), done: its.filter((i) => i.status === "done").length, errors: its.filter((i) => i.status === "error").length } };
    }),
  };
});

export const POST = route(async (req) => {
  const b = await req.json();
  const row = await db.insert("batches", { name: b.name || `Batch ${new Date().toISOString().slice(0, 16).replace("T", " ")}`, client_id: b.client_id || null, config: b.config || {}, status: "draft" });
  return { data: row[0] };
});
