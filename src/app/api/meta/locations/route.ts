import { route, qs } from "@/lib/api";
import { searchLocations } from "@/lib/meta";
export const GET = route(async (req) => {
  const q = (qs(req).get("q") || "").trim();
  return { data: q.length < 2 ? [] : await searchLocations(q) };
});
