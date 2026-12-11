export type MediaType = "image" | "video";

export type Profile = {
  id: string;
  username: string;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  role: "user" | "admin";
  is_premium: boolean;
  premium_until: string | null;
  last_seen: string | null;
  is_banned: boolean;
  created_at: string;
};

export type MiniProfile = Pick<Profile, "username" | "full_name" | "avatar_url" | "is_premium">;

export type Post = {
  id: string;
  user_id: string;
  content: string | null;
  media_url: string | null;
  media_type: MediaType | null;
  created_at: string;
  profiles: MiniProfile;
  likes: { count: number }[];
  comments: { count: number }[];
};

export type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles: MiniProfile;
};

export type Ad = {
  id: string;
  title: string;
  image_url: string | null;
  link_url: string | null;
  placement: "feed" | "stories" | "search";
  active: boolean;
  created_at: string;
};

export type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string | null;
  media_url: string | null;
  media_type: MediaType | null;
  read_at: string | null;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: "like" | "comment" | "follow" | "message" | "story_view" | "tip" | "live";
  post_id: string | null;
  read: boolean;
  created_at: string;
  actor: { username: string; full_name: string | null; avatar_url: string | null } | null;
};
