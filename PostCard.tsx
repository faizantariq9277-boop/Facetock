"use client";
import { useState } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Share2, Flag, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { timeAgo } from "@/lib/queries";
import type { Post } from "@/lib/types";
import { useMe } from "./MeProvider";
import { Avatar, PremiumBadge } from "./ui";
import Comments from "./Comments";
import TipButton from "./TipButton";

export default function PostCard({
  post,
  liked: initialLiked,
  onDeleted,
}: {
  post: Post;
  liked: boolean;
  onDeleted?: (id: string) => void;
}) {
  const { t } = useLang();
  const me = useMe();
  const [liked, setLiked] = useState(initialLiked);
  const [likeCount, setLikeCount] = useState(post.likes[0]?.count ?? 0);
  const [commentCount, setCommentCount] = useState(post.comments[0]?.count ?? 0);
  const [showComments, setShowComments] = useState(false);
  const [note, setNote] = useState("");
  const author = post.profiles;

  async function toggleLike() {
    const sb = createClient();
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    const { error } = next
      ? await sb.from("likes").insert({ user_id: me.id, post_id: post.id })
      : await sb.from("likes").delete().eq("user_id", me.id).eq("post_id", post.id);
    if (error) {
      setLiked(!next);
      setLikeCount((c) => c + (next ? -1 : 1));
    }
  }

  async function share() {
    const url = `${window.location.origin}/post/${post.id}`;
    try {
      if (navigator.share) await navigator.share({ url, title: "Social Connect" });
      else {
        await navigator.clipboard.writeText(url);
        setNote(t("linkCopied"));
      }
    } catch {}
  }

  async function remove() {
    if (!window.confirm(t("delete") + "?")) return;
    const { error } = await createClient().from("posts").delete().eq("id", post.id);
    if (error) return setNote(error.message);
    if (onDeleted) onDeleted(post.id);
    else window.location.href = "/";
  }

  async function report() {
    const reason = window.prompt(t("reportReason"))?.trim();
    if (!reason || reason.length < 3) return;
    const { error } = await createClient()
      .from("reports")
      .insert({ reporter_id: me.id, post_id: post.id, reported_user_id: post.user_id, reason: reason.slice(0, 300) });
    setNote(error ? error.message : t("reported"));
  }

  return (
    <article className="card3d overflow-hidden">
      <header className="flex items-center gap-3 p-4">
        <Link href={`/u/${author.username}`}>
          <Avatar url={author.avatar_url} name={author.full_name ?? author.username} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/u/${author.username}`} className="font-semibold block truncate">
            {author.full_name ?? author.username} <PremiumBadge show={author.is_premium} />
          </Link>
          <span className="text-xs text-slate-400">@{author.username} · {timeAgo(post.created_at)}</span>
        </div>
        {(post.user_id === me.id || me.isAdmin) && (
          <button onClick={remove} aria-label={t("delete")} className="text-slate-400 hover:text-red-400">
            <Trash2 size={18} />
          </button>
        )}
        {post.user_id !== me.id && (
          <button onClick={report} aria-label={t("report")} className="text-slate-400 hover:text-yellow-300">
            <Flag size={18} />
          </button>
        )}
      </header>

      {post.content && <p className="px-4 pb-3 whitespace-pre-wrap break-words">{post.content}</p>}

      {post.media_url && post.media_type === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.media_url} alt="" loading="lazy" className="w-full max-h-[32rem] object-cover" />
      )}
      {post.media_url && post.media_type === "video" && (
        <video src={post.media_url} controls playsInline preload="metadata" className="w-full max-h-[32rem] bg-black" />
      )}

      <footer className="flex items-center gap-6 px-4 py-3 text-sm">
        <button onClick={toggleLike} className={`flex items-center gap-1.5 ${liked ? "text-pink-400" : "text-slate-300"}`} aria-pressed={liked} aria-label={t("like")}>
          <Heart size={20} fill={liked ? "currentColor" : "none"} /> {likeCount}
        </button>
        <button onClick={() => setShowComments((s) => !s)} className="flex items-center gap-1.5 text-slate-300" aria-label={t("comment")}>
          <MessageCircle size={20} /> {commentCount}
        </button>
        {post.user_id !== me.id && <TipButton toUserId={post.user_id} postId={post.id} />}
        <button onClick={share} className="flex items-center gap-1.5 text-slate-300 ms-auto" aria-label={t("share")}>
          <Share2 size={20} />
        </button>
      </footer>
      {note && <p className="px-4 pb-3 text-xs text-cyan-300">{note}</p>}
      {showComments && <Comments postId={post.id} onAdded={() => setCommentCount((c) => c + 1)} />}
    </article>
  );
}
