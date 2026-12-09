import { route } from "@/lib/api";
import { db } from "@/lib/db";

import { pickClient as pick } from "@/lib/clients";

export const GET = route(async () => ({ data: await db.list("clients", { order: { col: "name" } }) }));
export const POST = route(async (req) => {
  const b = await req.json();
  if (!b.name?.trim()) throw new Error("Client name is required");
  return { data: (await db.insert("clients", pick(b)))[0] };
});
