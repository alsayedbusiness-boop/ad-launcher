import { route, qs } from "@/lib/api";
import { listInstagramAccounts } from "@/lib/meta";
export const GET = route(async (req) => {
  const q = qs(req);
  const r = await listInstagramAccounts(q.get("account") || "", q.get("page") || undefined, q.get("id") || undefined);
  return { data: r.accounts, notes: r.notes };
});
