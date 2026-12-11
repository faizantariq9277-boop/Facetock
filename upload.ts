import { createClient } from "./supabase/client";
import type { MediaType } from "./types";

const MB = 1024 * 1024;

export async function uploadMedia(
  bucket: "avatars" | "covers" | "posts" | "stories" | "chat",
  file: File,
  userId: string,
  premium = false
): Promise<{ url: string; type: MediaType }> {
  const isVideo = file.type.startsWith("video/");
  const isImage = file.type.startsWith("image/");
  if (!isVideo && !isImage) throw new Error("Only images and videos are allowed.");
  const max = isVideo ? (premium ? 50 : 25) * MB : 5 * MB;
  if (file.size > max) throw new Error(`File is too large (max ${max / MB} MB).`);
  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const sb = createClient();
  const { error } = await sb.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  const { data } = sb.storage.from(bucket).getPublicUrl(path);
  return { url: data.publicUrl, type: isVideo ? "video" : "image" };
}
