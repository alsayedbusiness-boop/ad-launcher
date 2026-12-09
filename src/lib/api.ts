import { NextResponse } from "next/server";
import { isAuthed } from "./auth";

export const json = (data: any, status = 200) => NextResponse.json(data, { status });

// Wrap a route handler: require login and turn thrown errors into JSON.
export function route<C = any>(fn: (req: Request, ctx: C) => Promise<Response | any>, opts: { public?: boolean } = {}) {
  return async (req: Request, ctx: C) => {
    try {
      if (!opts.public && !(await isAuthed())) return json({ error: "Not signed in" }, 401);
      const out = await fn(req, ctx);
      return out instanceof Response ? out : json(out ?? { ok: true });
    } catch (e: any) {
      console.error(e);
      return json({ error: e?.message || "Something went wrong" }, 400);
    }
  };
}

export const qs = (req: Request) => new URL(req.url).searchParams;
