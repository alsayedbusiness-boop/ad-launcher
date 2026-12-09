import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { route, qs } from "@/lib/api";
import { env } from "@/lib/env";
import { setSecret } from "@/lib/settings";

export const GET = route(async (req) => {
  const p = qs(req);
  const jar = await cookies();
  const back = (msg: string) => NextResponse.redirect(`${env.appUrl}/settings?${msg}`);
  if (p.get("error")) return back(`meta_error=${encodeURIComponent(p.get("error_description") || "Cancelled")}`);
  if (!p.get("state") || p.get("state") !== jar.get("meta_state")?.value) return back("meta_error=Invalid+state");
  jar.delete("meta_state");
  const v = env.metaApiVersion;
  const short = await fetch(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({
    client_id: env.metaAppId, client_secret: env.metaAppSecret, redirect_uri: `${env.appUrl}/api/meta/callback`, code: p.get("code") || "",
  })).then((r) => r.json());
  if (!short.access_token) return back(`meta_error=${encodeURIComponent(short.error?.message || "Token exchange failed")}`);
  const long = await fetch(`https://graph.facebook.com/${v}/oauth/access_token?` + new URLSearchParams({
    grant_type: "fb_exchange_token", client_id: env.metaAppId, client_secret: env.metaAppSecret, fb_exchange_token: short.access_token,
  })).then((r) => r.json());
  const token = long.access_token || short.access_token;
  const me = await fetch(`https://graph.facebook.com/${v}/me?fields=name&access_token=${token}`).then((r) => r.json());
  await setSecret("meta_token", token, {
    kind: "user", name: me.name || "", expires_at: long.expires_in ? new Date(Date.now() + long.expires_in * 1000).toISOString() : null,
  });
  return back("meta_connected=1");
});
