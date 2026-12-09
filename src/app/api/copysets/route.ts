import { route, qs } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = route(async (req) => {
  const client = qs(req).get("client");
  const all = await db.list("copy_sets", { order: { col: "created_at", asc: false } });
  return { data: all.filter((c) => !client || !c.client_id || c.client_id === client) };
});
export const POST = route(async (req) => {
  const b = await req.json();
  if (!b.name?.trim()) throw new Error("Give the copy set a name");
  return { data: (await db.insert("copy_sets", { name: b.name, client_id: b.client_id || null, bodies: b.bodies || [], titles: b.titles || [], descriptions: b.descriptions || [] }))[0] };
});
