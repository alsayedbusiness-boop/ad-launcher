import { route } from "@/lib/api";
import { env } from "@/lib/env";
import { deleteSetting, setSecret } from "@/lib/settings";

// Save a System User token (from Business Settings → System users). Never expires.
export const POST = route(async (req) => {
  const { token } = await req.json();
  if (!token || String(token).length < 50) throw new Error("That does not look like a Meta access token");
  const me = await fetch(`https://graph.facebook.com/${env.metaApiVersion}/me?fields=name&access_token=${encodeURIComponent(token)}`).then((r) => r.json());
  if (me.error) throw new Error(`Meta rejected the token: ${me.error.message}`);
  await setSecret("meta_token", String(token).trim(), { kind: "system_user", name: me.name || "System user", expires_at: null });
  return { ok: true, name: me.name };
});

export const DELETE = route(async () => { await deleteSetting("meta_token"); });
