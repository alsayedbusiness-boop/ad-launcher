import { route, qs } from "@/lib/api";
import { adPreview } from "@/lib/meta";
export const GET = route(async (req) => ({ html: await adPreview(qs(req).get("ad") || "", qs(req).get("format") || "MOBILE_FEED_STANDARD") }));
