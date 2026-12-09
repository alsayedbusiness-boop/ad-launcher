import { route, qs } from "@/lib/api";
import { listCampaigns } from "@/lib/meta";
export const GET = route(async (req) => ({ data: await listCampaigns(qs(req).get("account") || "") }));
