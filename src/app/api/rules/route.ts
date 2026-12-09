import { route } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = route(async () => {
  const rules = await db.list("rules", { order: { col: "created_at", asc: false } });
  const runs = await db.list("rule_runs", { order: { col: "id", asc: false }, limit: 100 });
  return { data: rules, runs };
});
export const POST = route(async (req) => {
  const b = await req.json();
  if (!b.client_id || !b.name || !b.config) throw new Error("Client, name and rule settings are required");
  return { data: (await db.insert("rules", { client_id: b.client_id, name: b.name, config: b.config, enabled: b.enabled ?? true }))[0] };
});
