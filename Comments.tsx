"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { errMsg, timeAgo } from "@/lib/queries";
import type { Comment } from "@/lib/types";
import { useMe } from "./MeProvider";
import { Avatar, PremiumBadge, Spinner } from "./ui";

const SELECT = "id, post_id, user_id, content, created_at, profiles(username, full_name, avatar_url, is_premium)";
const schema = z.string().trim().min(1).max(1000);

export default function Comments({ postId, onAdded }: { postId: string; onAdded: () => void }) {
  const { t } = useLang();
  const me = useMe();
  const [items, setItems] = useState<Comment[] | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    createClient()
      .from("comments")
      .select(SELECT)
      .eq("post_id", postId)
      .order("created_at", { ascending: true })
      .limit(100)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setErr(error.message);
        setItems((data ?? []) as unknown as Comment[]);
      });
    return () => {
      alive = false;
    };
  }, [postId]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(text);
    if (!parsed.success) return;
    setBusy(true);
    setErr("");
    const { data, error } = await createClient()
      .from("comments")
      .insert({ post_id: postId, user_id: me.id, content: parsed.data })
      .select(SELECT)
      .single();
    setBusy(false);
    if (error) return setErr(errMsg(error, t("error")));
    setItems((x) => [...(x ?? []), data as unknown as Comment]);
    setText("");
    onAdded();
  }

  return (
    <div className="border-t border-purple-500/20 px-4 py-3 space-y-3">
      {items === null ? (
        <Spinner />
      ) : (
        items.map((c) => (
          <div key={c.id} className="flex gap-2 text-sm">
            <Avatar url={c.profiles.avatar_url} name={c.profiles.full_name ?? c.profiles.username} size={28} />
            <div className="bg-[#0b0a1d] rounded-2xl px-3 py-2 min-w-0">
              <Link href={`/u/${c.profiles.username}`} className="font-semibold">
                {c.profiles.full_name ?? c.profiles.username} <PremiumBadge show={c.profiles.is_premium} />
              </Link>
              <p className="break-words whitespace-pre-wrap">{c.content}</p>
              <span className="text-[11px] text-slate-400">{timeAgo(c.created_at)}</span>
            </div>
          </div>
        ))
      )}
      <form onSubmit={add} className="flex gap-2">
        <input className="input-neon" maxLength={1000} placeholder={t("writeComment")} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-neon" disabled={busy || !text.trim()}>{t("send")}</button>
      </form>
      {err && <p className="text-red-400 text-xs">{err}</p>}
    </div>
  );
}
