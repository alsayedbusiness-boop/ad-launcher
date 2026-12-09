import { route, qs } from "@/lib/api";
import { listPages, listPixels } from "@/lib/meta";
export const GET = route(async (req) => {
  const a = qs(req).get("account") || "";
  const [pages, pixels] = await Promise.all([listPages(a), listPixels(a)]);
  return { data: pages, pixels };
});
