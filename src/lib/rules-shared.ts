export type RuleConfig = {
  metric: "cpa" | "roas" | "ctr" | "cpm" | "cpc" | "spend" | "results" | "hookRate";
  operator: "gt" | "lt";
  value: number;
  minSpend: number;
  window: "today" | "last_3d" | "last_7d" | "last_14d";
  action: "pause" | "notify";
  campaignContains?: string;
  resultAction?: string;
};

export const METRIC_LABELS: Record<RuleConfig["metric"], string> = {
  cpa: "Cost per result", roas: "ROAS", ctr: "CTR %", cpm: "CPM", cpc: "CPC", spend: "Spend", results: "Results", hookRate: "Hook rate %",
};

export function describeRule(c: RuleConfig) {
  return `${c.action === "pause" ? "Pause" : "Flag"} ads where ${METRIC_LABELS[c.metric]} ${c.operator === "gt" ? ">" : "<"} ${c.value} (${c.window.replace("_", " ")}, min spend ${c.minSpend})${c.campaignContains ? ` in campaigns containing "${c.campaignContains}"` : ""}`;
}

