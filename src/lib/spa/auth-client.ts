import { apiBase, assetUrl } from "@/lib/spa-config";

export const authEnabled = true;
export const GROK_PROVIDERS: { providerId: string; label: string }[] = [];

export const authClient = {
  signIn: {
    email: async ({ email, password }: { email: string; password: string }) => {
      if (!apiBase()) return { error: { message: "Ustaw adres API NAS w config.js" } };
      const r = await fetch(`${apiBase()}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) return { error: { message: await r.text() } };
      return { data: await r.json(), error: null };
    },
  },
  signUp: {
    email: async ({ email, password, name }: { email: string; password: string; name?: string }) => {
      if (!apiBase()) return { error: { message: "Ustaw adres API NAS w config.js" } };
      const r = await fetch(`${apiBase()}/api/auth/register`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      if (!r.ok) return { error: { message: await r.text() } };
      return { data: await r.json(), error: null };
    },
  },
  signOut: async () => ({ error: null }),
};

export async function signIn() {
  throw new Error("Logowanie Google/X działa po podłączeniu NAS.");
}

export async function signOut() {
  window.location.href = assetUrl("");
}
