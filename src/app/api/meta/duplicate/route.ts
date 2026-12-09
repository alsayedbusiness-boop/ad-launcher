import { route } from "@/lib/api";
import { copyAdSet, copyCampaign } from "@/lib/meta";

// { type: "adset", id, name, campaignId? } or { type: "campaign", id, name, adsets: [{id, name}] }
export const POST = route(async (req) => {
  const b = await req.json();
  if (b.type === "adset") return { id: await copyAdSet(b.id, b.name, b.campaignId) };
  const campaignId = await copyCampaign(b.id, b.name);
  const adsets = [];
  for (const as of b.adsets || []) adsets.push({ id: await copyAdSet(as.id, as.name, campaignId), name: as.name });
  return { campaignId, adsets };
});
