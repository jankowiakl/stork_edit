import { apiBase } from "@/lib/spa-config";
import { loadCache } from "@/lib/spa/store";

function csvEscape(v: unknown) {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function exportAnnotations({
  data,
}: {
  data: { format: "csv" | "json" | "geojson" | "manifest"; birdId?: string; status?: string };
}) {
  if (apiBase()) {
    const q = new URLSearchParams();
    q.set("format", data.format);
    if (data.birdId) q.set("birdId", data.birdId);
    if (data.status) q.set("status", data.status);
    const r = await fetch(`${apiBase()}/api/export?${q}`, { credentials: "include" });
    if (!r.ok) throw new Error(await r.text());
    return r.json() as Promise<{ filename: string; mime: string; body: string }>;
  }
  const { photos } = await loadCache();
  let rows = photos.slice();
  if (data.birdId) rows = rows.filter((p) => p.birdId === data.birdId);
  if (data.status === "interesting") rows = rows.filter((p) => p.isInteresting);
  else if (data.status && data.status !== "all") rows = rows.filter((p) => p.workStatus === data.status);

  if (data.format === "json") {
    return { filename: "stork-annotations.json", mime: "application/json", body: JSON.stringify(rows, null, 2) };
  }
  if (data.format === "geojson") {
    const body = JSON.stringify({
      type: "FeatureCollection",
      features: rows.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.longitude, p.latitude] },
        properties: p,
      })),
    });
    return { filename: "stork-annotations.geojson", mime: "application/geo+json", body };
  }
  if (data.format === "manifest") {
    const body = rows.map((p) => p.photoUrl).join("\n");
    return { filename: "stork-photo-urls.txt", mime: "text/plain", body };
  }
  const headers = [
    "id",
    "bird_id",
    "filename",
    "date_time",
    "latitude",
    "longitude",
    "work_status",
    "quality_selected",
    "pheno_period",
    "env_desc_en",
    "remarks",
    "photo_url",
  ];
  const lines = [headers.join(",")];
  for (const p of rows) {
    lines.push(
      [
        p.id,
        p.birdId,
        p.filename,
        p.dateTime,
        p.latitude,
        p.longitude,
        p.workStatus,
        p.annotation.quality_selected,
        p.annotation.pheno_period,
        p.annotation.env_desc_en,
        p.annotation.remarks,
        p.photoUrl,
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return { filename: "stork-annotations.csv", mime: "text/csv", body: lines.join("\n") };
}
