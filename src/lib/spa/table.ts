import { apiBase } from "@/lib/spa-config";
import { loadCache } from "@/lib/spa/store";
import type { TableRow, WorkStatus } from "@/lib/types";

export async function searchPhotos({
  data,
}: {
  data: {
    q?: string;
    birdId?: string;
    status?: "all" | WorkStatus | "interesting" | "review";
    page?: number;
    pageSize?: number;
    sort?: "date" | "bird" | "status" | "file";
  };
}) {
  if (apiBase()) {
    const q = new URLSearchParams();
    Object.entries(data).forEach(([k, v]) => {
      if (v != null && v !== "") q.set(k, String(v));
    });
    const r = await fetch(`${apiBase()}/api/photos?${q}`, { credentials: "include" });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  }
  const { photos } = await loadCache();
  let rows = photos.slice();
  if (data.birdId) rows = rows.filter((p) => p.birdId === data.birdId);
  if (data.status === "interesting") rows = rows.filter((p) => p.isInteresting);
  else if (data.status === "review") rows = rows.filter((p) => p.needsReview);
  else if (data.status && data.status !== "all") rows = rows.filter((p) => p.workStatus === data.status);
  const q = (data.q || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter(
      (p) =>
        p.filename.toLowerCase().includes(q) ||
        p.birdId.toLowerCase().includes(q) ||
        (p.annotation.env_desc_en || "").toLowerCase().includes(q) ||
        (p.annotation.remarks || "").toLowerCase().includes(q) ||
        (p.address || "").toLowerCase().includes(q),
    );
  }
  const sort = data.sort || "date";
  rows.sort((a, b) => {
    if (sort === "bird") return a.birdId.localeCompare(b.birdId) || (a.dateTime || "").localeCompare(b.dateTime || "");
    if (sort === "status") return a.workStatus.localeCompare(b.workStatus);
    if (sort === "file") return a.filename.localeCompare(b.filename);
    return (a.dateTime || "").localeCompare(b.dateTime || "") || a.filename.localeCompare(b.filename);
  });
  const page = data.page || 1;
  const pageSize = data.pageSize || 40;
  const start = (page - 1) * pageSize;
  const tableRows: TableRow[] = rows.slice(start, start + pageSize).map((p) => ({
    ...p,
    ring: null,
    phenoPeriod: p.annotation.pheno_period,
    flyGround: p.annotation.fly_ground,
    activityClass: p.annotation.activity_class,
    envDesc: p.annotation.env_desc_en,
    remarks: p.annotation.remarks,
  }));
  return { rows: tableRows, total: rows.length, page, pageSize };
}
