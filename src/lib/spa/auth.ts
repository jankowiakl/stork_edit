import type { AppUser, CurrentUserState } from "@/lib/auth/use-current-user";
import { apiBase } from "@/lib/spa-config";

const pagesUser: AppUser = {
  id: "pages-viewer",
  displayName: "Podgląd GitHub",
  primaryEmail: null,
  profileImageUrl: null,
  isDevFallback: false,
};

export const DEV_USER = pagesUser;

export function useCurrentUserState(): CurrentUserState {
  if (!apiBase()) return { user: pagesUser, isPending: false };
  return { user: pagesUser, isPending: false };
}

export function useCurrentUser(): AppUser | null {
  return useCurrentUserState().user;
}
