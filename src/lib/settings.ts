import { db } from "./db";
import { decrypt, encrypt } from "./crypto";

export async function getSetting<T = any>(key: string): Promise<T | null> {
  const row = await db.get("settings", { key });
  return row ? (row.value as T) : null;
}

export async function setSetting(key: string, value: any) {
  const existing = await db.get("settings", { key });
  if (existing) await db.update("settings", { key }, { value, updated_at: new Date().toISOString() });
  else await db.insert("settings", { key, value });
}

export async function deleteSetting(key: string) {
  await db.remove("settings", { key });
}

export async function getSecret(key: string): Promise<string | null> {
  const v = await getSetting<{ enc: string }>(key);
  return v?.enc ? decrypt(v.enc) : null;
}

export async function setSecret(key: string, plain: string, meta: Record<string, any> = {}) {
  await setSetting(key, { enc: encrypt(plain), ...meta });
}
