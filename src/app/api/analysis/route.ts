import { route, qs } from "@/lib/api";
import { aiReady, getMemory, saveMemory } from "@/lib/ai";

// The client's creative memory: notes, analysed creatives and playbook.
export const GET = route(async (req) => {
  const client = qs(req).get("client") || "";
  if (!client) throw new Error("Choose a client");
  return { ...(await getMemory(client)), ready: aiReady() };
});

export const PUT = route(async (req) => {
  const b = await req.json();
  if (!b.client) throw new Error("Choose a client");
  const mem = await getMemory(b.client);
  if (typeof b.notes === "string") mem.notes = b.notes.slice(0, 5000);
  await saveMemory(b.client, mem);
  return mem;
});
