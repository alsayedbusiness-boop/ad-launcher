import { route, qs } from "@/lib/api";
import { listFolder } from "@/lib/drive";
export const GET = route(async (req) => ({ data: await listFolder(qs(req).get("folder") || "root") }));
