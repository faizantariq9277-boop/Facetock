"use client";
import { useState } from "react";
import Link from "next/link";
import { Gift } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/LangProvider";
import { errMsg } from "@/lib/queries";

const AMOUNTS = [10, 50, 100, 500];

export default function TipButton({
  toUserId,
  postId,
  liveId,
  withLabel,
}: {
  toUserId: string;
  postId?: string;
  liveId?: string;
  withLabel?: boolean;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [poor, setPoor] = useState(false);

  async function send(amount: number) {
    setBusy(true);
    setMsg("");
    setPoor(false);
    const { error } = await createClient().rpc("send_tip", {
      p_to: toUserId,
      p_amount: amount,
      p_post: postId ?? null,
      p_live: liveId ?? null,
    });
    setBusy(false);
    if (error) {
      if (error.message.includes("insufficient_coins")) {
        setPoor(true);
        return setMsg(t("noCoins"));
      }
      return setMsg(errMsg(error, t("error")));
    }
    setMsg(t("tipSent"));
    setTimeout(() => {
      setOpen(false);
      setMsg("");
    }, 1500);
  }

  return (
    <span className="relative inline-block">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 text-yellow-300" aria-label={t("tip")}>
        <Gift size={20} /> {withLabel && <span className="text-sm">{t("tip")}</span>}
      </button>
      {open && (
        <div className="absolute bottom-full mb-2 end-0 z-20 w-56 card3d p-3 space-y-2">
          <div className="flex gap-2 flex-wrap">
            {AMOUNTS.map((a) => (
              <button key={a} disabled={busy} onClick={() => send(a)} className="btn-ghost text-sm px-3 py-1">
                {a}
              </button>
            ))}
          </div>
          {msg && <p className="text-xs text-cyan-300">{msg}</p>}
          {poor && <Link href="/wallet" className="text-xs underline text-yellow-300">{t("wallet")}</Link>}
        </div>
      )}
    </span>
  );
}
