import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { requireEnv } from "@/lib/env";
import { randomToken } from "@/lib/crypto";
import { googleAuthUrl } from "@/lib/drive";

export const GET = route(async () => {
  requireEnv("googleClientId");
  const state = randomToken();
  (await cookies()).set("g_state", state, { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/", secure: process.env.NODE_ENV === "production" });
  return NextResponse.redirect(googleAuthUrl(state));
});
