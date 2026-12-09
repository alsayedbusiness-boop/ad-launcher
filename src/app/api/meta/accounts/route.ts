import { route } from "@/lib/api";
import { listAdAccounts } from "@/lib/meta";
export const GET = route(async () => ({ data: await listAdAccounts() }));
