import { route, qs } from "@/lib/api";
import { listInstagramAccounts } from "@/lib/meta";
export const GET = route(async (req) => {
  const q = qs(req);
  return { data: await listInstagramAccounts(q.get("account") || "", q.get("page") || undefined) };
});
