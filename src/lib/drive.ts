import { env } from "./env";
import { getSecret, getSetting, setSecret } from "./settings";
import * as mock from "./mock";

// Google Drive (read-only) access through OAuth.
const SCOPES = ["https://www.googleapis.com/auth/drive.readonly", "openid", "email"];
const API = "https://www.googleapis.com/drive/v3";

export function googleAuthUrl(state: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", env.googleClientId);
  u.searchParams.set("redirect_uri", `${env.appUrl}/api/google/callback`);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", SCOPES.join(" "));
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("state", state);
  return u.toString();
}

export async function googleExchange(code: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: `${env.appUrl}/api/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const j: any = await res.json();
  if (!res.ok) throw new Error(j.error_description || j.error || "Google sign-in failed");
  if (!j.refresh_token) throw new Error("Google did not return a refresh token. Remove the app's access in your Google account and connect again.");
  let email = "";
  try {
    const payload = JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString());
    email = payload.email || "";
  } catch {}
  await setSecret("google_refresh", j.refresh_token, { email, connected_at: new Date().toISOString() });
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  return email;
}

let cached: { token: string; exp: number } | null = null;
export async function googleToken() {
  if (cached && cached.exp > Date.now()) return cached.token;
  const refresh = await getSecret("google_refresh");
  if (!refresh) throw new Error("Google Drive is not connected. Go to Settings → Connect Google Drive.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      refresh_token: refresh,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      grant_type: "refresh_token",
    }),
  });
  const j: any = await res.json();
  if (!res.ok) throw new Error(`Google Drive access expired (${j.error}). Reconnect it in Settings.`);
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  return cached.token;
}

export async function googleStatus() {
  if (env.demo) return { connected: true, email: "demo@example.com" };
  const v = await getSetting<any>("google_refresh");
  return { connected: !!v?.enc, email: v?.email || "" };
}

async function gapi(path: string, params: Record<string, string> = {}) {
  const u = new URL(`${API}/${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const res = await fetch(u, { headers: { Authorization: `Bearer ${await googleToken()}` }, cache: "no-store" });
  const j: any = await res.json();
  if (!res.ok) throw new Error(j.error?.message || "Google Drive error");
  return j;
}

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  thumbnailLink?: string;
  modifiedTime?: string;
  imageMediaMetadata?: { width: number; height: number };
  videoMediaMetadata?: { width: number; height: number; durationMillis: string };
};

const FILE_FIELDS = "id,name,mimeType,size,thumbnailLink,modifiedTime,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis),shortcutDetails(targetId,targetMimeType)";
const SHORTCUT = "application/vnd.google-apps.shortcut";
// Treat a shortcut as the folder/file it points to.
function resolve(f: any): DriveFile {
  if (f.mimeType === SHORTCUT && f.shortcutDetails) return { ...f, id: f.shortcutDetails.targetId, mimeType: f.shortcutDetails.targetMimeType };
  return f;
}
const common = { supportsAllDrives: "true", includeItemsFromAllDrives: "true" };

export async function listFolder(folderId: string): Promise<DriveFile[]> {
  if (env.demo) return mock.driveList(folderId);
  const out: DriveFile[] = [];
  let pageToken = "";
  do {
    const j = await gapi("files", {
      ...common,
      // "shared" = the "Shared with me" view.
      q: folderId === "shared" ? "sharedWithMe = true and trashed = false" : `'${folderId.replace(/'/g, "")}' in parents and trashed = false`,
      fields: `nextPageToken,files(${FILE_FIELDS})`,
      pageSize: "1000",
      orderBy: "folder,name",
      ...(pageToken ? { pageToken } : {}),
    });
    out.push(...j.files.map(resolve));
    pageToken = j.nextPageToken || "";
  } while (pageToken);
  return out;
}

export async function searchDrive(text: string): Promise<DriveFile[]> {
  if (env.demo) return mock.driveList("root").filter((f) => f.name.toLowerCase().includes(text.toLowerCase()));
  const j = await gapi("files", {
    ...common,
    corpora: "allDrives",
    q: `name contains '${text.replace(/'/g, "")}' and trashed = false and (mimeType contains 'image/' or mimeType contains 'video/' or mimeType = 'application/vnd.google-apps.folder')`,
    fields: `files(${FILE_FIELDS})`,
    pageSize: "200",
  });
  return j.files;
}

export async function sharedDrives(): Promise<{ id: string; name: string }[]> {
  if (env.demo) return [{ id: "shared1", name: "Agency Shared Drive" }];
  const j = await gapi("drives", { pageSize: "100" });
  return j.drives || [];
}

export async function fileMeta(id: string): Promise<DriveFile & { parents?: string[] }> {
  if (env.demo) return mock.driveMeta(id);
  return gapi(`files/${id}`, { ...common, fields: `${FILE_FIELDS},parents` });
}

// Download a byte range (end exclusive). Used to stream large videos to Meta in chunks.
export async function downloadRange(id: string, start?: number, end?: number): Promise<ArrayBuffer> {
  if (env.demo) return mock.driveBytes(id, start, end);
  const headers: Record<string, string> = { Authorization: `Bearer ${await googleToken()}` };
  if (start !== undefined && end !== undefined) headers.Range = `bytes=${start}-${end - 1}`;
  const res = await fetch(`${API}/files/${id}?alt=media&supportsAllDrives=true`, { headers, cache: "no-store" });
  if (!res.ok && res.status !== 206) throw new Error(`Drive download failed (${res.status})`);
  return res.arrayBuffer();
}

export async function thumbnail(id: string, size = 400): Promise<Response> {
  if (env.demo) return mock.driveThumb(id);
  const meta = await gapi(`files/${id}`, { ...common, fields: "thumbnailLink,mimeType" });
  if (!meta.thumbnailLink) return new Response(null, { status: 404 });
  const link = meta.thumbnailLink.replace(/=s\d+$/, `=s${size}`);
  const res = await fetch(link, { headers: { Authorization: `Bearer ${await googleToken()}` } });
  return new Response(res.body, {
    status: res.status,
    headers: { "Content-Type": res.headers.get("content-type") || "image/jpeg", "Cache-Control": "private, max-age=3600" },
  });
}
