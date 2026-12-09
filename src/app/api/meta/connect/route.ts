import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { env, requireEnv } from "@/lib/env";
import { randomToken } from "@/lib/crypto";

const SCOPES = ["ads_management", "ads_read", "business_management", "pages_show_list", "pages_read_engagement", "pages_manage_ads", "instagram_basic"];

export const GET = route(async () => {
  requireEnv("metaAppId");
  const state = randomToken();
  (await cookies()).set("meta_state", state, { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/", secure: process.env.NODE_ENV === "production" });
  const u = new URL(`https://www.facebook.com/${env.metaApiVersion}/dialog/oauth`);
  u.searchParams.set("client_id", env.metaAppId);
  u.searchParams.set("redirect_uri", `${env.appUrl}/api/meta/callback`);
  // Facebook Login for Business uses a configuration (which holds the permissions);
  // classic Facebook Login uses the scope list.
  if (env.metaLoginConfigId) {
    u.searchParams.set("config_id", env.metaLoginConfigId);
    u.searchParams.set("override_default_response_type", "true");
    u.searchParams.set("response_type", "code");
  } else u.searchParams.set("scope", SCOPES.join(","));
  u.searchParams.set("state", state);
  return NextResponse.redirect(u);
});
