"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Film, MessageCircle, Bell, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { useMe } from "./MeProvider";

export default function BottomNav() {
  const { t } = useLang();
  const me = useMe();
  const path = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const sb = createClient();
    let alive = true;
    sb.from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", me.id)
      .eq("read", false)
      .then(({ count }) => alive && setUnread(count ?? 0));
    const ch = sb
      .channel(`nav-notifs-${me.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${me.id}` },
        () => setUnread((n) => n + 1)
      )
      .subscribe();
    const reset = () => setUnread(0);
    window.addEventListener("notifs-read", reset);
    return () => {
      alive = false;
      window.removeEventListener("notifs-read", reset);
      sb.removeChannel(ch);
    };
  }, [me.id]);

  const items = [
    { href: "/", label: t("home"), Icon: Home },
    { href: "/videos", label: t("videos"), Icon: Film },
    { href: "/chat", label: t("chat"), Icon: MessageCircle },
    { href: "/notifications", label: t("alerts"), Icon: Bell },
    { href: `/u/${me.username}`, label: t("profile"), Icon: User },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 backdrop-blur bg-[#0d0b22]/90 border-t border-purple-500/30 pb-[env(safe-area-inset-bottom)]">
      <ul className="max-w-xl mx-auto grid grid-cols-5">
        {items.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "text-cyan-300" : "text-slate-400"}`}
              >
                <span className={active ? "drop-shadow-[0_0_8px_rgba(34,211,238,0.9)]" : ""}>
                  <Icon size={22} />
                </span>
                {label}
                {href === "/notifications" && unread > 0 && (
                  <span className="absolute top-1 left-1/2 ml-2 min-w-4 h-4 px-1 rounded-full bg-pink-500 text-white text-[10px] flex items-center justify-center">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
