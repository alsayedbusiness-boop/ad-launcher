import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { evaluateRule } from "@/lib/rules";
export const maxDuration = 60;
// POST { apply: false } = dry run (shows which ads match). { apply: true } = run now.
export const POST = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const rule = await db.get("rules", { id: (await ctx.params).id });
  if (!rule) throw new Error("Rule not found");
  const { apply } = await req.json().catch(() => ({ apply: false }));
  const hits = await evaluateRule(rule, !!apply);
  return { data: hits.map((h) => ({ id: h.id, name: h.name, spend: h.spend, cpa: h.cpa, roas: h.roas, ctr: h.ctr, results: h.results })) };
});
