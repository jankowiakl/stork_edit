import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { canEditAll, loadProfile } from "./access";
import type { TableRow, WorkStatus } from "@/lib/types";

const querySchema = z.object({
  q: z.string().optional(),
  birdId: z.string().optional(),
  status: z.enum(["all", "unstarted", "draft", "done", "rejected", "interesting", "review"]).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(10).max(100).default(40),
  sort: z.enum(["date", "bird", "status", "file"]).optional(),
});

export const searchPhotos = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => querySchema.parse(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const { ensureSeed } = await import("./seed");
    await ensureSeed(sql);
    const profile = await loadProfile(context.userId);
    const params: unknown[] = [];
    const where: string[] = ["1=1"];
    if (profile.role === "annotator" && !canEditAll(profile)) {
      params.push(profile.individualIds.length ? profile.individualIds : ["__none__"]);
      where.push(`p.bird_id = any($${params.length}::text[])`);
    }
    if (data.birdId) {
      params.push(data.birdId);
      where.push(`p.bird_id = $${params.length}`);
    }
    if (data.status === "interesting") where.push(`a.is_interesting = true`);
    else if (data.status === "review") where.push(`p.needs_review = true`);
    else if (data.status && data.status !== "all") {
      params.push(data.status);
      where.push(`coalesce(a.work_status,'unstarted') = $${params.length}`);
    }
    if (data.q && data.q.trim()) {
      params.push(`%${data.q.trim().toLowerCase()}%`);
      const i = params.length;
      where.push(
        `(lower(p.filename) like $${i} or lower(p.bird_id) like $${i} or lower(coalesce(a.env_desc_en,'')) like $${i} or lower(coalesce(a.remarks,'')) like $${i} or lower(coalesce(p.address,'')) like $${i})`,
      );
    }
    const order =
      data.sort === "bird"
        ? "p.bird_id, p.date_time"
        : data.sort === "status"
          ? "a.work_status, p.date_time"
          : data.sort === "file"
            ? "p.filename"
            : "p.date_time, p.filename";
    const whereSql = where.join(" and ");
    const total = await sql.query<{ n: number }>(
      `select count(*)::int as n from photos p left join photo_annotations a on a.photo_id=p.id where ${whereSql}`,
      params,
    );
    params.push(data.pageSize);
    params.push((data.page - 1) * data.pageSize);
    const rows = await sql.query<{
      id: number;
      bird_id: string;
      filename: string;
      date_time: string | null;
      latitude: number;
      longitude: number;
      altitude_m: number | null;
      elevation_m: number | null;
      gps_time: string | null;
      photo_url: string;
      work_status: WorkStatus;
      analysed: string | null;
      quality_selected: string | null;
      is_interesting: boolean;
      is_duplicate: boolean;
      needs_review: boolean;
      ring: string | null;
      pheno_period: string | null;
      fly_ground: string | null;
      activity_class: string | null;
      env_desc_en: string | null;
      remarks: string | null;
    }>(
      `select p.id, p.bird_id, p.filename, p.date_time::text as date_time, p.latitude, p.longitude,
              p.altitude_m, p.elevation_m, p.gps_time::text as gps_time, p.photo_url,
              coalesce(a.work_status,'unstarted') as work_status, a.analysed, a.quality_selected,
              coalesce(a.is_interesting,false) as is_interesting, p.is_duplicate, p.needs_review,
              i.ring, a.pheno_period, a.fly_ground, a.activity_class, a.env_desc_en, a.remarks
         from photos p
         left join photo_annotations a on a.photo_id=p.id
         left join individuals i on i.id=p.bird_id
        where ${whereSql}
        order by ${order}
        limit $${params.length - 1} offset $${params.length}`,
      params,
    );
    const items: TableRow[] = rows.map((r) => ({
      id: r.id,
      birdId: r.bird_id,
      filename: r.filename,
      dateTime: r.date_time,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      altitudeM: r.altitude_m == null ? null : Number(r.altitude_m),
      elevationM: r.elevation_m == null ? null : Number(r.elevation_m),
      gpsTime: r.gps_time,
      photoUrl: r.photo_url,
      workStatus: r.work_status,
      analysed: r.analysed,
      qualitySelected: r.quality_selected,
      isInteresting: Boolean(r.is_interesting),
      isDuplicate: Boolean(r.is_duplicate),
      needsReview: Boolean(r.needs_review),
      ring: r.ring,
      phenoPeriod: r.pheno_period,
      flyGround: r.fly_ground,
      activityClass: r.activity_class,
      envDesc: r.env_desc_en,
      remarks: r.remarks,
    }));
    return { items, total: total[0]?.n ?? 0, page: data.page, pageSize: data.pageSize };
  });
