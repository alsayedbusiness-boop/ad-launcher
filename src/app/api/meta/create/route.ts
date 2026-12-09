import { route } from "@/lib/api";
import { createAdSet, createCampaign } from "@/lib/meta";

// { account, currency, pageId, campaign: NewCampaign } → new campaign + first ad set
// { account, currency, pageId, existing: {id, objective, cbo, name} } → new ad set in an existing campaign
export const POST = route(async (req) => {
  const b = await req.json();
  if (!b.account) throw new Error("Choose a client or ad account first");
  let camp: { id: string; objective: string; cbo: boolean; name: string };
  if (b.campaign) {
    const id = await createCampaign(b.account, b.campaign, b.currency);
    camp = { id, objective: b.campaign.objective, cbo: !!b.campaign.cbo, name: b.campaign.name };
  } else camp = b.existing;
  try {
    const adsetId = await createAdSet(b.account, camp, b.adset, { pageId: b.pageId, currency: b.currency });
    return { campaignId: camp.id, adset: { id: adsetId, name: b.adset.name, campaignName: camp.name } };
  } catch (e: any) {
    // The campaign was made but the ad set failed: say so, so it is not created twice.
    if (b.campaign) throw new Error(`Campaign "${camp.name}" was created (paused), but the ad set failed: ${e.message}. Fix it and add the ad set to that existing campaign.`);
    throw e;
  }
});
