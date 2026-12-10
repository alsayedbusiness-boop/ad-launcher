import { route } from "@/lib/api";
import { buildPlaybook, getMemory, saveMemory } from "@/lib/ai";

export const maxDuration = 300;

// Turn all analysed creatives into the client's playbook (patterns, checklist, next tests).
export const POST = route(async (req) => {
  const b = await req.json();
  if (!b.client) throw new Error("Choose a client");
  const playbook = await buildPlaybook(await getMemory(b.client));
  const mem = await getMemory(b.client);
  mem.playbook = { ...playbook, at: new Date().toISOString(), basedOn: Object.keys(mem.items).length };
  await saveMemory(b.client, mem);
  return mem.playbook;
});
