import { route, qs } from "@/lib/api";
import { db } from "@/lib/db";
import { adReport, byCreative } from "@/lib/insights";
export const maxDuration = 60;
export const GET = route(async (req) => {
  const p = qs(req);
  const client = await db.get("clients", { id: p.get("client") || "" });
  if (!client?.ad_account_id) throw new Error("Choose a client with an ad account");
  const resultAction = p.get("result") || client.defaults?.resultAction || "purchase";
  const rows = await adReport(client.ad_account_id, p.get("preset") || "last_7d", resultAction);
  return { data: p.get("group") === "creative" ? byCreative(rows) : rows, currency: client.currency, resultAction };
});
