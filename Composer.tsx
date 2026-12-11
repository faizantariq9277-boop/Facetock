"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { POST_SELECT, errMsg } from "@/lib/queries";
import { uploadMedia } from "@/lib/upload";
import type { MediaType, Post } from "@/lib/types";
import { useMe } from "./MeProvider";
import { Avatar } from "./ui";

export default function Composer({ onPosted }: { onPosted: (p: Post) => void }) {
  const { t } = useLang();
  const me = useMe();
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  async function submit() {
    const content = text.trim();
    if (!content && !file) return;
    if (content.length > 2000) return setErr("Max 2000 characters.");
    setBusy(true);
    setErr("");
    try {
      let media: { url: string; type: MediaType } | null = null;
      if (file) media = await uploadMedia("posts", file, me.id, me.isPremium);
      const { data, error } = await createClient()
        .from("posts")
        .insert({ user_id: me.id, content: content || null, media_url: media?.url ?? null, media_type: media?.type ?? null })
        .select(POST_SELECT)
        .single();
      if (error) throw error;
      onPosted(data as unknown as Post);
      setText("");
      setFile(null);
      if (input.current) input.current.value = "";
    } catch (e) {
      setErr(errMsg(e, t("error")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card3d p-4 space-y-3">
      <div className="flex gap-3">
        <Avatar url={me.avatarUrl} name={me.fullName ?? me.username} />
        <textarea
          className="input-neon resize-none"
          rows={2}
          maxLength={2000}
          placeholder={t("whatsOnMind")}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {preview && file && (
        <div className="rounded-xl overflow-hidden">
          {file.type.startsWith("video/") ? (
            <video src={preview} controls playsInline className="w-full max-h-72 bg-black" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="w-full max-h-72 object-cover" />
          )}
        </div>
      )}
      {err && <p className="text-red-400 text-sm">{err}</p>}
      <div className="flex items-center justify-between">
        <button type="button" className="btn-ghost flex items-center gap-2" onClick={() => input.current?.click()}>
          <ImagePlus size={18} /> {t("photoVideo")}
        </button>
        <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button className="btn-neon" onClick={submit} disabled={busy || (!text.trim() && !file)}>
          {busy ? t("posting") : t("post")}
        </button>
      </div>
    </div>
  );
}
