"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { useMe } from "./MeProvider";

export default function FollowButton({ targetId, initial }: { targetId: string; initial: boolean }) {
  const { t } = useLang();
  const me = useMe();
  const router = useRouter();
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    const sb = createClient();
    const { error } = following
      ? await sb.from("follows").delete().eq("follower_id", me.id).eq("following_id", targetId)
      : await sb.from("follows").insert({ follower_id: me.id, following_id: targetId });
    setBusy(false);
    if (!error) {
      setFollowing(!following);
      router.refresh();
    }
  }

  return (
    <button onClick={toggle} disabled={busy} className={following ? "btn-ghost" : "btn-neon"}>
      {following ? t("unfollow") : t("follow")}
    </button>
  );
}
