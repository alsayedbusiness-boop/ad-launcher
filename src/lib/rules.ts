import { db } from "./db";
import { adReport, type AdRow } from "./insights";
import { setStatus } from "./meta";

import { describeRule, METRIC_LABELS, type RuleConfig } from "./rules-shared";
export { describeRule, METRIC_LABELS, type RuleConfig };

export function matchRule(c: RuleConfig, rows: AdRow[]) {
  return rows.filter((r) => {
    if (r.status !== "ACTIVE") return false;
    if (r.spend < (c.minSpend || 0)) return false;
    if (c.campaignContains && !r.campaign.toLowerCase().includes(c.campaignContains.toLowerCase())) return false;
    // CPA with zero results counts as infinite (no conversions after min spend).
    const v = c.metric === "cpa" && r.results === 0 ? Infinity : (r[c.metric] as number);
    return c.operator === "gt" ? v > c.value : v < c.value;
  });
}

export async function evaluateRule(rule: any, apply: boolean) {
  const client = await db.get("clients", { id: rule.client_id });
  if (!client?.ad_account_id) throw new Error("Client has no ad account");
  const c = rule.config as RuleConfig;
  const rows = await adReport(client.ad_account_id, c.window, c.resultAction || client.defaults?.resultAction || "purchase");
  const hits = matchRule(c, rows);
  if (apply) {
    for (const h of hits) {
      let detail = `${METRIC_LABELS[c.metric]} = ${Number.isFinite(h[c.metric] as number) ? (h[c.metric] as number).toFixed(2) : "∞"}, spend ${h.spend.toFixed(2)}`;
      if (c.action === "pause") {
        try { await setStatus(h.id, "PAUSED"); } catch (e: any) { detail += ` – pause failed: ${e.message}`; }
      }
      await db.insert("rule_runs", { rule_id: rule.id, ad_id: h.id, ad_name: h.name, action: c.action, detail });
    }
    await db.update("rules", { id: rule.id }, { last_run_at: new Date().toISOString() });
  }
  return hits;
}

export async function runAllRules() {
  const rules = await db.list("rules", { eq: { enabled: true } });
  let actions = 0;
  for (const r of rules) {
    // Run each rule at most once per hour.
    if (r.last_run_at && Date.now() - new Date(r.last_run_at).getTime() < 55 * 60 * 1000) continue;
    try { actions += (await evaluateRule(r, true)).length; } catch {}
  }
  return actions;
}
