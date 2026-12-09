import { route } from "@/lib/api";
import { env } from "@/lib/env";
import { getSetting } from "@/lib/settings";
import { googleStatus } from "@/lib/drive";

export const GET = route(async () => {
  const m = env.demo ? { enc: "x", name: "Demo Media Buyer", kind: "demo" } : await getSetting<any>("meta_token");
  return {
    demo: env.demo,
    meta: { connected: !!m?.enc, name: m?.name || "", kind: m?.kind || "", expires_at: m?.expires_at || null },
    google: await googleStatus(),
    config: {
      metaApp: !!env.metaAppId && !!env.metaAppSecret,
      google: !!env.googleClientId && !!env.googleClientSecret,
      cron: !!env.cronSecret,
      apiVersion: env.metaApiVersion,
      appUrl: env.appUrl,
    },
  };
});
