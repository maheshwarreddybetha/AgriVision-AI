import type { CommunityCrop } from "./communityForumUiText";

export interface CommunityReply {
  id?: string;
  _id?: string;
  authorName: string;
  role: "farmer" | "expert";
  text: string;
  isAcceptedAnswer?: boolean;
  createdAt?: string;
}

export interface CommunityPost {
  id: string;
  _id?: string;
  authorName: string;
  authorLocation?: { state?: string; district?: string; mandal?: string };
  crop: CommunityCrop;
  title: string;
  description: string;
  imageDataUrl?: string;
  isSolved: boolean;
  upvotes: number;
  replies: CommunityReply[];
  createdAt?: string;
  updatedAt?: string;
}

export const COMMUNITY_CACHE_KEY = "ayvam-community-posts-v1";
export const COMMUNITY_CROPS: CommunityCrop[] = [
  "rice", "cotton", "chilli", "maize", "groundnut", "tomato",
  "wheat", "sugarcane", "tur", "soybean", "potato", "banana", "other",
];

const COMMUNITY_CROP_ALIASES: Record<string, CommunityCrop> = {
  chili: "chilli",
  chilly: "chilli",
  paddy: "rice",
  corn: "maize",
  peanut: "groundnut",
  arhar: "tur",
  tuvar: "tur",
  "red gram": "tur",
  redgram: "tur",
  "sugar cane": "sugarcane",
};

export function normalizeCrop(value: unknown): CommunityCrop {
  const c = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (COMMUNITY_CROP_ALIASES[c]) return COMMUNITY_CROP_ALIASES[c];
  return (COMMUNITY_CROPS as string[]).includes(c) ? (c as CommunityCrop) : "other";
}

export function parseCommunityPosts(value: unknown): CommunityPost[] {
  if (!Array.isArray(value)) return [];
  const out: CommunityPost[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const p = raw as Record<string, unknown>;
    const id = String(p.id ?? p._id ?? "");
    if (!id || typeof p.title !== "string" || typeof p.description !== "string") continue;
    const repliesRaw = Array.isArray(p.replies) ? p.replies : [];
    out.push({
      id,
      authorName: typeof p.authorName === "string" ? p.authorName : "Farmer",
      authorLocation: {
        state: typeof (p.authorLocation as any)?.state === "string" ? (p.authorLocation as any).state : "",
        district: typeof (p.authorLocation as any)?.district === "string" ? (p.authorLocation as any).district : "",
        mandal: typeof (p.authorLocation as any)?.mandal === "string" ? (p.authorLocation as any).mandal : "",
      },
      crop: normalizeCrop(p.crop),
      title: p.title,
      description: p.description,
      imageDataUrl: typeof p.imageDataUrl === "string" ? p.imageDataUrl : "",
      isSolved: Boolean(p.isSolved),
      upvotes: typeof p.upvotes === "number" && Number.isFinite(p.upvotes) ? p.upvotes : 0,
      replies: repliesRaw
        .filter((r: any) => r && typeof r.text === "string")
        .map((r: any) => ({
          id: r.id ?? r._id,
          authorName: typeof r.authorName === "string" ? r.authorName : "Farmer",
          role: r.role === "expert" ? "expert" : "farmer",
          text: r.text,
          isAcceptedAnswer: Boolean(r.isAcceptedAnswer),
          createdAt: typeof r.createdAt === "string" ? r.createdAt : undefined,
        })),
      createdAt: typeof p.createdAt === "string" ? p.createdAt : undefined,
      updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : undefined,
    });
  }
  return out.sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export function filterCommunityPosts(
  posts: CommunityPost[],
  opts: { crop?: string; search?: string; solved?: string }
): CommunityPost[] {
  const crop = opts.crop && opts.crop !== "all" ? normalizeCrop(opts.crop) : null;
  const q = (opts.search || "").trim().toLowerCase();
  return posts.filter((p) => {
    if (crop && p.crop !== crop) return false;
    if (opts.solved === "true" && !p.isSolved) return false;
    if (opts.solved === "false" && p.isSolved) return false;
    if (q && ![p.title, p.description, p.authorName].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
}

export function buildCommunityQuery(opts: { crop?: string; search?: string; solved?: string }): string {
  const params = new URLSearchParams();
  if (opts.crop && opts.crop !== "all") params.set("crop", normalizeCrop(opts.crop));
  if (opts.search?.trim()) params.set("search", opts.search.trim());
  if (opts.solved === "true" || opts.solved === "false") params.set("solved", opts.solved);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function formatLocation(loc?: { state?: string; district?: string; mandal?: string }): string {
  return [loc?.state, loc?.district, loc?.mandal].filter(Boolean).join(", ");
}

/** Scales to fit within maxSize on the longest edge. Pure — unit-testable. */
export function computeResizeDimensions(
  width: number, height: number, maxSize = 800
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width, height };
  }
  const longest = Math.max(width, height);
  if (longest <= maxSize) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxSize / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
