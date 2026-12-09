import { route } from "@/lib/api";
import { clearSession } from "@/lib/auth";
export const POST = route(async () => { await clearSession(); }, { public: true });
