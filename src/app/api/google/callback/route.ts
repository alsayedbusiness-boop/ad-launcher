import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { route, qs } from "@/lib/api";
import { env } from "@/lib/env";
import { googleExchange } from "@/lib/drive";
import { deleteSetting } from "@/lib/settings";

export const GET = route(async (req) => {
  const p = qs(req);
  const jar = await cookies();
  const back = (m: string) => NextResponse.redirect(`${env.appUrl}/settings?${m}`);
  if (p.get("error")) return back(`google_error=${encodeURIComponent(p.get("error")!)}`);
  if (!p.get("state") || p.get("state") !== jar.get("g_state")?.value) return back("google_error=Invalid+state");
  jar.delete("g_state");
  try { await googleExchange(p.get("code") || ""); } catch (e: any) { return back(`google_error=${encodeURIComponent(e.message)}`); }
  return back("google_connected=1");
});

export const DELETE = route(async () => { await deleteSetting("google_refresh"); });
