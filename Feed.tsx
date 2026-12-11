"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { POST_SELECT, errMsg, getLikedSet } from "@/lib/queries";
import type { Ad, MediaType, Post } from "@/lib/types";
import { useMe } from "./MeProvider";
import PostCard from "./PostCard";
import Composer from "./Composer";
import AdCard from "./AdCard";
import { ErrorBox, Spinner } from "./ui";

const PAGE = 10;

export default function Feed({
  userId,
  mediaType,
  scope = "all",
  showComposer = false,
  showAds = true,
}: {
  userId?: string;
  mediaType?: MediaType;
  scope?: "all" | "following";
  showComposer?: boolean;
  showAds?: boolean;
}) {
  const { t } = useLang();
  const me = useMe();
  const [posts, setPosts] = useState<Post[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const doneRef = useRef(false);
  const cursor = useRef<string | null>(null);
  const gen = useRef(0);
  const followIds = useRef<string[] | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (busy.current || doneRef.current) return;
    busy.current = true;
    const g = gen.current;
    setLoading(true);
    setError("");
    try {
      const sb = createClient();
      let q = sb.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(PAGE);
      if (cursor.current) q = q.lt("created_at", cursor.current);
      if (userId) q = q.eq("user_id", userId);
      if (mediaType) q = q.eq("media_type", mediaType);
      if (scope === "following") {
        if (!followIds.current) {
          const { data } = await sb.from("follows").select("following_id").eq("follower_id", me.id);
          followIds.current = [...(data ?? []).map((r: { following_id: string }) => r.following_id), me.id];
        }
        q = q.in("user_id", followIds.current);
      }
      const { data, error: qErr } = await q;
      if (qErr) throw qErr;
      const rows = (data ?? []) as unknown as Post[];
      const likedNow = await getLikedSet(sb, me.id, rows);
      if (g !== gen.current) return;
      if (rows.length > 0) cursor.current = rows[rows.length - 1].created_at;
      if (rows.length < PAGE) {
        doneRef.current = true;
        setDone(true);
      }
      setPosts((p) => [...p, ...rows]);
      setLiked((s) => new Set([...s, ...likedNow]));
    } catch (e) {
      if (g === gen.current) setError(errMsg(e, t("error")));
    } finally {
      if (g === gen.current) {
        busy.current = false;
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, mediaType, scope, me.id]);

  useEffect(() => {
    gen.current += 1;
    busy.current = false;
    doneRef.current = false;
    cursor.current = null;
    followIds.current = null;
    setPosts([]);
    setLiked(new Set());
    setDone(false);
    loadMore();
  }, [loadMore]);

  useEffect(() => {
    if (!showAds || me.isPremium) return;
    createClient()
      .from("ads")
      .select("*")
      .eq("active", true)
      .eq("placement", "feed")
      .then(({ data }) => setAds((data ?? []) as Ad[]));
  }, [showAds, me.isPremium]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "500px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, posts.length]);

  return (
    <div className="space-y-4">
      {showComposer && <Composer onPosted={(p) => setPosts((x) => [p, ...x])} />}
      {posts.map((p, i) => (
        <div key={p.id} className="space-y-4">
          <PostCard post={p} liked={liked.has(p.id)} onDeleted={(id) => setPosts((x) => x.filter((y) => y.id !== id))} />
          {ads.length > 0 && !me.isPremium && (i + 1) % 5 === 0 && <AdCard ad={ads[Math.floor(i / 5) % ads.length]} />}
        </div>
      ))}
      {loading && <Spinner />}
      {error && <ErrorBox text={error} onRetry={loadMore} retryLabel={t("retry")} />}
      {!loading && !error && posts.length === 0 && done && (
        <p className="text-center text-slate-400 py-10">{mediaType === "video" ? t("noVideos") : t("noPosts")}</p>
      )}
      {done && posts.length > 0 && <p className="text-center text-xs text-slate-500 py-4">{t("endOfFeed")}</p>}
      <div ref={sentinel} className="h-px" />
    </div>
  );
}
