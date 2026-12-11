"use client";
import { useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useLang } from "@/lib/LangProvider";
import { Avatar, PremiumBadge } from "./ui";
import { useOnline } from "./PresenceProvider";
import FollowButton from "./FollowButton";
import Feed from "./Feed";
import TipButton from "./TipButton";

type Props = {
  profile: { id: string; username: string; fullName: string | null; bio: string | null; avatarUrl: string | null; coverUrl: string | null; isPremium: boolean };
  counts: { followers: number; following: number; posts: number };
  isFollowing: boolean;
  isMe: boolean;
};

export default function ProfileView({ profile, counts, isFollowing, isMe }: Props) {
  const { t } = useLang();
  const online = useOnline().has(profile.id);
  const [tab, setTab] = useState<"posts" | "videos">("posts");
  const tabCls = (a: boolean) =>
    `flex-1 py-2 text-sm font-semibold border-b-2 ${a ? "border-cyan-400 text-cyan-200" : "border-transparent text-slate-400"}`;

  return (
    <div className="space-y-4">
      <div className="card3d overflow-hidden">
        <div className="h-36 bg-gradient-to-br from-blue-700 via-purple-700 to-cyan-600">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {profile.coverUrl && <img src={profile.coverUrl} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="px-4 pb-4">
          <div className="-mt-10 flex items-end justify-between">
            <span className="rounded-full border-4 border-[#12102a] inline-block">
              <Avatar url={profile.avatarUrl} name={profile.fullName ?? profile.username} size={84} />
            </span>
            <div className="flex gap-2">
              {isMe ? (
                <Link href="/settings" className="btn-ghost">{t("editProfile")}</Link>
              ) : (
                <>
                  <Link href={`/chat/${profile.id}`} className="btn-ghost flex items-center gap-1" aria-label={t("message")}>
                    <MessageCircle size={18} />
                  </Link>
                  <TipButton toUserId={profile.id} withLabel />
                  <FollowButton targetId={profile.id} initial={isFollowing} />
                </>
              )}
            </div>
          </div>
          <h1 className="mt-2 text-xl font-bold">
            {profile.fullName ?? profile.username} <PremiumBadge show={profile.isPremium} />
          </h1>
          <p className="text-sm text-slate-400">
            @{profile.username}
            {!isMe && <span className={online ? "text-green-400" : ""}> · {online ? t("online") : t("offline")}</span>}
          </p>
          {profile.bio && <p className="mt-2 text-sm whitespace-pre-wrap break-words">{profile.bio}</p>}
          <div className="mt-3 flex gap-6 text-sm">
            <span><b>{counts.posts}</b> {t("posts")}</span>
            <span><b>{counts.followers}</b> {t("followers")}</span>
            <span><b>{counts.following}</b> {t("following")}</span>
          </div>
        </div>
      </div>
      <div className="flex">
        <button className={tabCls(tab === "posts")} onClick={() => setTab("posts")}>{t("posts")}</button>
        <button className={tabCls(tab === "videos")} onClick={() => setTab("videos")}>{t("videos")}</button>
      </div>
      <Feed key={tab} userId={profile.id} mediaType={tab === "videos" ? "video" : undefined} showAds={false} />
    </div>
  );
}
