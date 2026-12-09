import { route } from "@/lib/api";
import { checkPassword, createSession } from "@/lib/auth";

const attempts = new Map<string, { n: number; t: number }>();

export const POST = route(async (req) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const a = attempts.get(ip) || { n: 0, t: Date.now() };
  if (Date.now() - a.t > 15 * 60_000) { a.n = 0; a.t = Date.now(); }
  if (a.n >= 8) throw new Error("Too many attempts. Try again in 15 minutes.");
  const { password } = await req.json();
  if (!checkPassword(String(password || ""))) {
    a.n++; attempts.set(ip, a);
    await new Promise((r) => setTimeout(r, 600));
    throw new Error("Wrong password");
  }
  attempts.delete(ip);
  await createSession();
  return { ok: true };
}, { public: true });
