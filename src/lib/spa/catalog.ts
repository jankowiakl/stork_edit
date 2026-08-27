import { apiBase } from "@/lib/spa-config";
import { loadCache, toSummary } from "@/lib/spa/store";
import type { GpsPoint, Individual, PhotoRecord } from "@/lib/types";

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${apiBase()}${path}`);
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<T>;
}

export async function listIndividuals(): Promise<Individual[]> {
  if (apiBase()) return getJson("/api/individuals");
  const { individuals } = await loadCache();
  return individuals;
}

export async function getBirdTrack({ data }: { data: { birdId: string } }) {
  if (apiBase()) return getJson(`/api/birds/${encodeURIComponent(data.birdId)}`);
  const { photos, gps } = await loadCache();
  const track = photos.filter((p) => p.birdId === data.birdId).map(toSummary);
  const points: GpsPoint[] = gps[data.birdId] || [];
  return { track, gps: points, gpsCount: points.length };
}

export async function getPhotoRecord({ data }: { data: { photoId: number } }): Promise<PhotoRecord | null> {
  if (apiBase()) return getJson(`/api/photos/${data.photoId}`);
  const { photos } = await loadCache();
  return photos.find((p) => p.id === data.photoId) ?? null;
}
