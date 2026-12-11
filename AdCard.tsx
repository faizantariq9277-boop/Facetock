"use client";
import type { Ad } from "@/lib/types";
import { safeUrl } from "@/lib/queries";
import { useLang } from "@/lib/LangProvider";

export default function AdCard({ ad }: { ad: Ad }) {
  const { t } = useLang();
  const link = safeUrl(ad.link_url);
  const img = safeUrl(ad.image_url);
  const body = (
    <div className="card3d overflow-hidden border-yellow-400/30">
      <p className="px-4 pt-3 text-xs text-yellow-300">{t("sponsored")}</p>
      {img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" className="mt-2 w-full max-h-72 object-cover" />
      )}
      <p className="p-4 font-semibold">{ad.title}</p>
    </div>
  );
  return link ? (
    <a href={link} target="_blank" rel="noopener noreferrer sponsored" className="block">
      {body}
    </a>
  ) : (
    body
  );
}
