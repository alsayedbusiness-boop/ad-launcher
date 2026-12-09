import { route } from "@/lib/api";
import { sharedDrives } from "@/lib/drive";
export const GET = route(async () => ({ data: await sharedDrives() }));
