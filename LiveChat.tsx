"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { errMsg } from "@/lib/queries";
import { useMe } from "./MeProvider";

type Item = { id: string; kind: "chat" | "gift"; name: string; text: string };
type Row = { id: string; content: string; profiles: { username: string; full_name: string | null } };

export default function LiveChat({ liveId }: { liveId: string }) {
  const { t } = useLang();
  const me = useMe();
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const names = useRef(new Map<string, string>());
  const box = useRef<HTMLDivElement>(null);

  const nameOf = useCallback(async (uid: string) => {
    const cached = names.current.get(uid);
    if (cached) return cached;
    const { data } = await createClient().from("profiles").select("username, full_name").eq("id", uid).maybeSingle();
    const n = data ? (data.full_name ?? data.username) : "?";
    names.current.set(uid, n);
    return n;
  }, []);

  const add = useCallback(
    (it: Item) => setItems((x) => (x.some((y) => y.id === it.id) ? x : [...x.slice(-99), it])),
    []
  );

  useEffect(() => {
    const sb = createClient();
    let alive = true;
    sb.from("live_comments")
      .select("id, content, profiles(username, full_name)")
      .eq("live_id", liveId)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (!alive) return;
        const rows = ((data ?? []) as unknown as Row[]).reverse();
        setItems(rows.map((r) => ({ id: r.id, kind: "chat", name: r.profiles.full_name ?? r.profiles.username, text: r.content })));
      });
    const ch = sb
      .channel(`live-chat-${liveId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_comments", filter: `live_id=eq.${liveId}` }, async (p) => {
        const r = p.new as { id: string; user_id: string; content: string };
        add({ id: r.id, kind: "chat", name: await nameOf(r.user_id), text: r.content });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "live_gifts", filter: `live_id=eq.${liveId}` }, async (p) => {
        const r = p.new as { id: string; sender_id: string; amount: number };
        add({ id: r.id, kind: "gift", name: await nameOf(r.sender_id), text: String(r.amount) });
      })
      .subscribe();
    return () => {
      alive = false;
      sb.removeChannel(ch);
    };
  }, [liveId, add, nameOf]);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [items.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const content = text.trim().slice(0, 300);
    if (!content) return;
    setErr("");
    const { data, error } = await createClient().from("live_comments").insert({ live_id: liveId, user_id: me.id, content }).select("id").single();
    if (error) return setErr(errMsg(error, t("error")));
    add({ id: data.id as string, kind: "chat", name: me.fullName ?? me.username, text: content });
    setText("");
  }

  return (
    <div className="card3d p-3 space-y-2">
      <div ref={box} className="h-48 overflow-y-auto space-y-1 text-sm">
        {items.map((i) =>
          i.kind === "gift" ? (
            <p key={i.id} className="text-yellow-300">🎁 <b>{i.name}</b> {t("sentGift")} {i.text} {t("coins")}</p>
          ) : (
            <p key={i.id} className="break-words"><b className="text-cyan-300">{i.name}</b> {i.text}</p>
          )
        )}
      </div>
      {err && <p className="text-red-400 text-xs">{err}</p>}
      <form onSubmit={send} className="flex gap-2">
        <input className="input-neon" maxLength={300} placeholder={t("writeComment")} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-neon px-3" disabled={!text.trim()} aria-label={t("send")}><Send size={18} /></button>
      </form>
    </div>
  );
}
