"use client";
import { useLang } from "@/lib/LangProvider";

export default function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <button type="button" className="text-sm text-cyan-300 underline" onClick={() => setLang(lang === "en" ? "ur" : "en")}>
      {lang === "en" ? "اردو" : "English"}
    </button>
  );
}
