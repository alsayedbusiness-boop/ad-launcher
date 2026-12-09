export type Ratio = "9x16" | "4x5" | "1x1" | "16x9" | "other";

export type MediaFile = {
  id: string; // Google Drive file id
  name: string;
  mimeType: string;
  size?: number;
  width?: number;
  height?: number;
  ratio: Ratio;
};

export type CreativeGroup = {
  key: string;
  baseName: string;
  files: MediaFile[];
  thumbnailFileId?: string; // optional custom video thumbnail (Drive image)
};

export type CopyConfig = {
  bodies: string[];
  titles: string[];
  descriptions: string[];
  cta: string;
  link: string;
  displayLink?: string;
  utm?: string;
};

export type Override = Partial<{ adName: string; bodies: string[]; titles: string[]; link: string; cta: string }>;

export type PostAd = { objectStoryId: string; label: string };

export type BatchConfig = {
  clientId?: string;
  adAccountId: string;
  pageId: string;
  igUserId?: string;
  adsets: { id: string; name: string; campaignName?: string }[];
  groups: CreativeGroup[];
  posts: PostAd[]; // reuse existing posts (keeps likes & comments)
  copy: CopyConfig;
  naming: string;
  status: "PAUSED" | "ACTIVE";
  enhancements: Record<string, boolean>; // feature -> enabled (true = OPT_IN)
  sendEnhancements: boolean;
  multiAdvertiser: boolean;
  goLiveAt?: string | null;
  overrides: Record<string, Override>;
  clientName?: string;
  autoGroup?: boolean;
};

export type AssetState = {
  kind: "image" | "video";
  name: string;
  size?: number;
  status: "pending" | "uploading" | "processing" | "ready" | "error";
  hash?: string;
  videoId?: string;
  sessionId?: string;
  offset?: number;
  thumbUrl?: string;
  error?: string;
};
