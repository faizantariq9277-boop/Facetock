"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { errMsg } from "@/lib/queries";
import { uploadMedia } from "@/lib/upload";
import { useMe } from "./MeProvider";
import { Avatar } from "./ui";

type Story = {
  id: string;
  user_id: string;
  media_url: string;
  media_type: "image" | "video";
  created_at: string;
  profiles: { username: string; full_name: string | null; avatar_url: string | null };
};
type Group = { userId: string; name: string; avatar: string | null; items: Story[] };

export default function Stories() {
  const { t } = useLang();
  const me = useMe();
  const [groups, setGroups] = useState<Group[]>([]);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<{ g: number; i: number } | null>(null);
  const [viewCount, setViewCount] = useState(0);
  const [msg, setMsg] = useState("");
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const sb = createClient();
    const [{ data }, { data: views }] = await Promise.all([
      sb
        .from("stories")
        .select("id, user_id, media_url, media_type, created_at, profiles(username, full_name, avatar_url)")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true }),
      sb.from("story_views").select("story_id").eq("viewer_id", me.id),
    ]);
    const map = new Map<string, Group>();
    ((data ?? []) as unknown as Story[]).forEach((s) => {
      const g = map.get(s.user_id) ?? {
        userId: s.user_id,
        name: s.profiles.full_name ?? s.profiles.username,
        avatar: s.profiles.avatar_url,
        items: [],
      };
      g.items.push(s);
      map.set(s.user_id, g);
    });
    const list = [...map.values()].sort((a, b) => (a.userId === me.id ? -1 : b.userId === me.id ? 1 : 0));
    setGroups(list);
    setSeen(new Set((views ?? []).map((v: { story_id: string }) => v.story_id)));
  }, [me.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setMsg("");
    try {
      const media = await uploadMedia("stories", file, me.id, me.isPremium);
      const { error } = await createClient().from("stories").insert({ user_id: me.id, media_url: media.url, media_type: media.type });
      if (error) throw error;
      await load();
    } catch (e) {
      setMsg(errMsg(e, t("error")));
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  const cur = open ? groups[open.g]?.items[open.i] : undefined;

  const next = () =>
    setOpen((o) => {
      if (!o) return o;
      const g = groups[o.g];
      if (o.i + 1 < g.items.length) return { g: o.g, i: o.i + 1 };
      if (o.g + 1 < groups.length) return { g: o.g + 1, i: 0 };
      return null;
    });
  const prev = () =>
    setOpen((o) => {
      if (!o) return o;
      if (o.i > 0) return { g: o.g, i: o.i - 1 };
      if (o.g > 0) return { g: o.g - 1, i: groups[o.g - 1].items.length - 1 };
      return o;
    });

  useEffect(() => {
    if (!cur) return;
    let cancelled = false;
    const sb = createClient();
    setViewCount(0);
    if (cur.user_id !== me.id) {
      sb.from("story_views")
        .upsert({ story_id: cur.id, viewer_id: me.id }, { onConflict: "story_id,viewer_id", ignoreDuplicates: true })
        .then(() => !cancelled && setSeen((s) => new Set(s).add(cur.id)));
    } else {
      sb.from("story_views")
        .select("viewer_id", { count: "exact", head: true })
        .eq("story_id", cur.id)
        .then(({ count }) => !cancelled && setViewCount(count ?? 0));
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (cur.media_type === "image") timer = setTimeout(next, 5000);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur?.id]);

  async function removeStory() {
    if (!cur || !window.confirm(t("delete") + "?")) return;
    await createClient().from("stories").delete().eq("id", cur.id);
    setOpen(null);
    load();
  }

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1">
        <button className="flex flex-col items-center gap-1 text-xs min-w-16" onClick={() => input.current?.click()} disabled={uploading} aria-label={t("addStory")}>
          <span className="relative">
            <Avatar url={me.avatarUrl} name={me.fullName ?? me.username} size={56} />
            <span className="absolute -bottom-1 -end-1 bg-cyan-400 text-black rounded-full p-0.5">
              <Plus size={14} />
            </span>
          </span>
          {uploading ? t("loading") : t("addStory")}
        </button>
        <input ref={input} type="file" accept="image/*,video/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
        {groups.map((g, gi) => {
          const allSeen = g.items.every((s) => seen.has(s.id)) || g.userId === me.id;
          return (
            <button key={g.userId} className="flex flex-col items-center gap-1 text-xs min-w-16" onClick={() => setOpen({ g: gi, i: 0 })}>
              <span className={allSeen ? "ring-seen" : "ring-story"}>
                <span className="block bg-[#07060f] rounded-full p-0.5">
                  <Avatar url={g.avatar} name={g.name} size={52} />
                </span>
              </span>
              <span className="max-w-16 truncate">{g.userId === me.id ? t("yourStory") : g.name}</span>
            </button>
          );
        })}
      </div>
      {msg && <p className="text-red-400 text-xs">{msg}</p>}

      {cur && open && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col" role="dialog" aria-modal="true">
          <div className="flex gap-1 p-2">
            {groups[open.g].items.map((s, idx) => (
              <div key={s.id} className={`h-1 flex-1 rounded ${idx <= open.i ? "bg-cyan-300" : "bg-white/25"}`} />
            ))}
          </div>
          <div className="flex items-center gap-2 px-3 py-2">
            <Avatar url={groups[open.g].avatar} name={groups[open.g].name} size={32} />
            <span className="font-semibold flex-1 truncate">{groups[open.g].name}</span>
            {cur.user_id === me.id && (
              <>
                <span className="flex items-center gap-1 text-sm text-cyan-300"><Eye size={16} /> {viewCount} {t("views")}</span>
                <button onClick={removeStory} aria-label={t("delete")}><Trash2 size={20} /></button>
              </>
            )}
            <button onClick={() => setOpen(null)} aria-label="Close"><X size={26} /></button>
          </div>
          <div className="relative flex-1 flex items-center justify-center min-h-0">
            {cur.media_type === "video" ? (
              <video key={cur.id} src={cur.media_url} autoPlay muted playsInline controls={false} onEnded={next} className="max-h-full max-w-full" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={cur.id} src={cur.media_url} alt="" className="max-h-full max-w-full object-contain" />
            )}
            <button className="absolute inset-y-0 left-0 w-1/3" onClick={prev} aria-label="Previous" />
            <button className="absolute inset-y-0 right-0 w-1/3" onClick={next} aria-label="Next" />
          </div>
        </div>
      )}
    </>
  );
}
