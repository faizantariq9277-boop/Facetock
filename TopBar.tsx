"use client";
import Link from "next/link";
import { Radio, Search } from "lucide-react";
import { useLang } from "@/lib/LangProvider";
import LangSwitch from "./LangSwitch";

export default function TopBar() {
  const { t } = useLang();
  return (
    <header className="fixed top-0 inset-x-0 z-30 backdrop-blur bg-[#07060f]/80 border-b border-purple-500/20">
      <div className="max-w-xl mx-auto h-14 px-4 flex items-center justify-between">
        <Link href="/" className="text-xl font-extrabold neon-text">{t("appName")}</Link>
        <div className="flex items-center gap-4">
          <LangSwitch />
          <Link href="/live" aria-label={t("live")} className="text-pink-400">
            <Radio size={22} />
          </Link>
          <Link href="/search" aria-label={t("search")} className="text-cyan-300">
            <Search size={22} />
          </Link>
        </div>
      </div>
    </header>
  );
}
