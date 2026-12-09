import { route, qs } from "@/lib/api";
import { listAdSets } from "@/lib/meta";
export const GET = route(async (req) => ({ data: await listAdSets(qs(req).get("account") || "") }));
