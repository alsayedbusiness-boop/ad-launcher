import { route, qs } from "@/lib/api";
import { searchDrive } from "@/lib/drive";
export const GET = route(async (req) => ({ data: await searchDrive(qs(req).get("q") || "") }));
