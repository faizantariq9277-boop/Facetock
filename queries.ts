import type { Post } from "./types";

export const POST_SELECT =
  "id, user_id, content, media_url, media_type, created_at, profiles(username, full_name, avatar_url, is_premium), likes(count), comments(count)";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getLikedSet(sb: any, meId: string, posts: Post[]) {
  if (posts.length === 0) return new Set<string>();
  const { data } = await sb
    .from("likes")
    .select("post_id")
    .eq("user_id", meId)
    .in("post_id", posts.map((p) => p.id));
  return new Set<string>((data ?? []).map((r: { post_id: string }) => r.post_id));
}

export function safeUrl(url: string | null | undefined) {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  return new Date(iso).toLocaleDateString();
}

export function errMsg(e: unknown, fallback: string) {
  if (typeof e === "object" && e && "message" in e) return String((e as { message: unknown }).message);
  return fallback;
}
