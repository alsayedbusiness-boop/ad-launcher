import { route, qs } from "@/lib/api";
import { pagePosts } from "@/lib/meta";
export const GET = route(async (req) => ({ data: await pagePosts(qs(req).get("page") || "") }));
