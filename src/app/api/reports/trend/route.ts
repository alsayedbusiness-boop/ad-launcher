import { route, qs } from "@/lib/api";
import { db } from "@/lib/db";
import { daily, periods } from "@/lib/insights";
import { derive } from "@/lib/metrics";
export const maxDuration = 60;

// One creative's (or ad's) metrics per day.
export const GET = route(async (req) => {
  const p = qs(req);
  const client = await db.get("clients", { id: p.get("client") || "" });
  if (!client?.ad_account_id) throw new Error("Choose a client with an ad account");
  const ids = (p.get("ids") || "").split(",").filter(Boolean).slice(0, 50);
  if (!ids.length) throw new Error("No ads given");
  const per = periods(p.get("preset") || "last_7d");
  const days = await daily(client.ad_account_id, per.cur, client.defaults?.resultAction || "purchase", ids);
  return { days: days.map((d) => ({ date: d.date, ...derive(d) })) };
});
