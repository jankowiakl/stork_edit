import { applyConditional, type AnnotationDraft } from "@/lib/annotation-schema";
import { apiBase } from "@/lib/spa-config";
import { loadCache } from "@/lib/spa/store";
import type { PhotoRecord } from "@/lib/types";

export async function saveAnnotation({
  data,
}: {
  data: { photoId: number; expectedVersion?: number; markDone: boolean; values: AnnotationDraft };
}) {
  if (!apiBase()) {
    return {
      ok: false as const,
      errors: [{ message: "Zapis wymaga backendu na NAS. Ustaw apiBase w config.js." }],
    };
  }
  const r = await fetch(`${apiBase()}/api/photos/${data.photoId}/annotation`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<{ ok: true; record: PhotoRecord } | { ok: false; errors: { message: string }[] }>;
}

export async function nextUnstarted({ data }: { data: { birdId?: string; afterPhotoId?: number } }) {
  if (apiBase()) {
    const q = new URLSearchParams();
    if (data.birdId) q.set("birdId", data.birdId);
    if (data.afterPhotoId) q.set("afterPhotoId", String(data.afterPhotoId));
    const r = await fetch(`${apiBase()}/api/next-unstarted?${q}`, { credentials: "include" });
    if (!r.ok) throw new Error(await r.text());
    return r.json() as Promise<{ photoId: number | null }>;
  }
  const { photos } = await loadCache();
  const start = data.afterPhotoId ? photos.findIndex((p) => p.id === data.afterPhotoId) + 1 : 0;
  const ordered = data.birdId
    ? [...photos.filter((p) => p.birdId === data.birdId), ...photos.filter((p) => p.birdId !== data.birdId)]
    : photos;
  const from = data.birdId ? ordered : photos;
  const idx = data.afterPhotoId ? from.findIndex((p) => p.id === data.afterPhotoId) : start - 1;
  const slice = from.slice(idx + 1).concat(from.slice(0, Math.max(idx, 0)));
  const hit = slice.find((p) => p.workStatus === "unstarted");
  return { photoId: hit?.id ?? null };
}

export { applyConditional };
