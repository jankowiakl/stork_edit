export type StorkConfig = {
  apiBase: string;
};

declare global {
  interface Window {
    STORK_CONFIG?: StorkConfig;
  }
}

export function apiBase(): string {
  const raw = window.STORK_CONFIG?.apiBase || "";
  return raw.replace(/\/$/, "");
}

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}${path.replace(/^\//, "")}`;
}
