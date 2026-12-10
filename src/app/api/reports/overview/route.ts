import { route, qs } from "@/lib/api";
import { db } from "@/lib/db";
import { daily, periods, sumDays } from "@/lib/insights";
import { derive } from "@/lib/metrics";
export const maxDuration = 60;

// Client dashboard: totals for the period, the period before it, and a value per day.
export const GET = route(async (req) => {
  const p = qs(req);
  const client = await db.get("clients", { id: p.get("client") || "" });
  if (!client?.ad_account_id) throw new Error("Choose a client with an ad account");
  const resultAction = client.defaults?.resultAction || "purchase";
  const per = periods(p.get("preset") || "last_7d");
  const [cur, prev] = await Promise.all([
    daily(client.ad_account_id, per.cur, resultAction),
    daily(client.ad_account_id, per.prev, resultAction),
  ]);
  return {
    currency: client.currency, resultAction, range: per.cur, prevRange: per.prev,
    totals: derive(sumDays(cur)), prevTotals: derive(sumDays(prev)),
    days: cur.map((d) => ({ date: d.date, ...derive(d) })),
    prevDays: prev.map((d) => ({ date: d.date, ...derive(d) })),
  };
});
