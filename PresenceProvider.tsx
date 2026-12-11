"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const OnlineContext = createContext<Set<string>>(new Set());

export function PresenceProvider({ meId, children }: { meId: string; children: React.ReactNode }) {
  const [online, setOnline] = useState<Set<string>>(new Set());

  useEffect(() => {
    const sb = createClient();
    const ch = sb.channel("online-users", { config: { presence: { key: meId } } });
    ch.on("presence", { event: "sync" }, () => {
      setOnline(new Set(Object.keys(ch.presenceState())));
    }).subscribe(async (status) => {
      if (status === "SUBSCRIBED") await ch.track({ at: Date.now() });
    });
    const touch = () => {
      sb.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", meId).then(() => {});
    };
    touch();
    const beat = setInterval(touch, 60000);
    return () => {
      clearInterval(beat);
      sb.removeChannel(ch);
    };
  }, [meId]);

  return <OnlineContext.Provider value={online}>{children}</OnlineContext.Provider>;
}

export const useOnline = () => useContext(OnlineContext);
