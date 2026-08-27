import { apiBase } from "@/lib/spa-config";
import type { Profile } from "@/lib/types";

const publicProfile: Profile = {
  userId: "pages-viewer",
  email: null,
  name: "Podgląd GitHub",
  role: "viewer",
  isActive: true,
  mustChangePassword: false,
  individualIds: [],
};

export async function getMyProfile(): Promise<Profile | null> {
  if (!apiBase()) return publicProfile;
  const r = await fetch(`${apiBase()}/api/me`, { credentials: "include" });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<Profile>;
}
