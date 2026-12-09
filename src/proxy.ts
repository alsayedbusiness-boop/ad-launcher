import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Optimistic auth gate: unauthenticated visitors are sent to /login.
// API routes verify the session again themselves.
const PUBLIC = [/^\/login/, /^\/privacy/, /^\/share\//, /^\/api\/auth\//, /^\/api\/share\//, /^\/api\/cron\//, /^\/_next\//, /^\/favicon/];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();
  const token = req.cookies.get("al_session")?.value;
  const secret = process.env.SESSION_SECRET || (process.env.DEMO_MODE === "1" ? "demo-session-secret-demo-session" : "");
  let ok = false;
  if (token && secret) {
    try { await jwtVerify(token, new TextEncoder().encode(secret)); ok = true; } catch {}
  }
  if (ok) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
