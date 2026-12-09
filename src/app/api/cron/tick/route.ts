import { route, json } from "@/lib/api";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { goLiveDue, prepareBatch, stepBatch, log } from "@/lib/engine";
import { runAllRules } from "@/lib/rules";
export const maxDuration = 60;

// Called every 5 minutes by Supabase pg_cron (see supabase/cron.sql).
async function tick(req: Request) {
  if (!env.cronSecret || req.headers.get("authorization") !== `Bearer ${env.cronSecret}`) return json({ error: "unauthorized" }, 401);
  const started = Date.now();
  const out: any = { launched: [], stepped: [], live: 0, ruleActions: 0 };
  const now = Date.now();
  for (const b of await db.list("batches", { eq: { status: "scheduled" } })) {
    if (b.scheduled_at && new Date(b.scheduled_at).getTime() <= now) {
      try { await prepareBatch(b.id); out.launched.push(b.id); }
      catch (e: any) { await db.update("batches", { id: b.id }, { status: "failed" }); await log(b.id, `Scheduled launch failed: ${e.message}`, "error"); }
    }
  }
  for (const b of await db.list("batches", { eq: { status: "launching" } })) {
    const left = 45_000 - (Date.now() - started);
    if (left < 5_000) break;
    await stepBatch(b.id, Math.min(left, 30_000));
    out.stepped.push(b.id);
  }
  out.live = await goLiveDue();
  if (Date.now() - started < 30_000) out.ruleActions = await runAllRules();
  return json(out);
}
export const POST = route(tick, { public: true });
export const GET = route(tick, { public: true });
