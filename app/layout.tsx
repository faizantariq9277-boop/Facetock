import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { MeProvider } from "@/components/MeProvider";
import { PresenceProvider } from "@/components/PresenceProvider";
import TopBar from "@/components/TopBar";
import BottomNav from "@/components/BottomNav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const profile = data as Profile | null;
  if (!profile) redirect("/login");

  if (profile.is_banned) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 text-center">
        <p className="card3d p-6 text-red-300">Your account has been suspended. / آپ کا اکاؤنٹ معطل کر دیا گیا ہے۔</p>
      </main>
    );
  }

  const premiumActive =
    profile.is_premium && (!profile.premium_until || new Date(profile.premium_until) > new Date());

  return (
    <MeProvider
      me={{
        id: profile.id,
        username: profile.username,
        fullName: profile.full_name,
        avatarUrl: profile.avatar_url,
        isPremium: premiumActive,
        isAdmin: profile.role === "admin",
      }}
    >
      <PresenceProvider meId={profile.id}>
        <TopBar />
        <main className="max-w-xl mx-auto pt-16 pb-24 px-3">{children}</main>
        <BottomNav />
      </PresenceProvider>
    </MeProvider>
  );
}
