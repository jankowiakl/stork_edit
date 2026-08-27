import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { canExport, loadProfile } from "./access";

const exportSchema = z.object({
  format: z.enum(["csv", "json", "geojson", "manifest"]),
  birdId: z.string().optional(),
  status: z.enum(["all", "unstarted", "draft", "done", "rejected", "interesting"]).optional(),
});

function csvEscape(v: unknown) {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const exportAnnotations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: unknown) => exportSchema.parse(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const { ensureSeed } = await import("./seed");
    await ensureSeed(sql);
    const profile = await loadProfile(context.userId);
    if (!canExport(profile)) throw new Error("Brak uprawnień do eksportu.");
    const params: unknown[] = [];
    const where: string[] = ["1=1"];
    if (profile.role === "annotator") {
      params.push(profile.individualIds.length ? profile.individualIds : ["__none__"]);
      where.push(`p.bird_id = any($${params.length}::text[])`);
    }
    if (data.birdId) {
      params.push(data.birdId);
      where.push(`p.bird_id = $${params.length}`);
    }
    if (data.status === "interesting") where.push(`a.is_interesting = true`);
    else if (data.status && data.status !== "all") {
      params.push(data.status);
      where.push(`coalesce(a.work_status,'unstarted') = $${params.length}`);
    }
    const rows = await sql.query<Record<string, unknown>>(
      `select p.bird_id, i.ring, i.sex, i.site, p.filename, p.date_time::text as date_time,
              p.latitude, p.longitude, p.altitude_m, p.elevation_m, p.gps_time::text as gps_time,
              p.address, p.country, p.close_city, p.geo_desc, p.photo_url,
              a.work_status, a.analysed, a.quality_selected, a.pheno_period, a.residence,
              a.feather_perc, a.feather_occ, a.ciconia_num, a.env_desc_en, a.remarks, a.altitude,
              a.fly_ground, a.above_ground, a.height_class_100m, a.thermal_updraft, a.activity_class,
              a.agriculture_type, a.foraging_habitat_group, a.roost_site_group, a.period_day,
              a.artificial_lights, a.water_presence_class, a.spec1_abund, a.spec1_name,
              a.spec2_abund, a.spec2_name, a.is_interesting
         from photos p
         left join photo_annotations a on a.photo_id=p.id
         left join individuals i on i.id=p.bird_id
        where ${where.join(" and ")}
        order by p.bird_id, p.date_time, p.filename`,
      params,
    );

    const columns = [
      "bird_id",
      "ring",
      "sex",
      "site",
      "filename",
      "date_time",
      "latitude",
      "longitude",
      "altitude_m",
      "elevation_m",
      "gps_time",
      "address",
      "country",
      "close_city",
      "geo_desc",
      "photo_url",
      "work_status",
      "analysed",
      "quality_selected",
      "pheno_period",
      "residence",
      "feather_perc",
      "feather_occ",
      "ciconia_num",
      "env_desc_en",
      "remarks",
      "altitude",
      "fly_ground",
      "above_ground",
      "height_class_100m",
      "thermal_updraft",
      "activity_class",
      "agriculture_type",
      "foraging_habitat_group",
      "roost_site_group",
      "period_day",
      "artificial_lights",
      "water_presence_class",
      "spec1_abund",
      "spec1_name",
      "spec2_abund",
      "spec2_name",
      "is_interesting",
    ];

    if (data.format === "json") {
      return { filename: "stork-edit.json", mime: "application/json", body: JSON.stringify(rows, null, 2) };
    }
    if (data.format === "manifest") {
      const manifest = rows.map((r) => ({
        bird: r.bird_id,
        filename: r.filename,
        url: r.photo_url,
        status: r.work_status,
        interesting: r.is_interesting,
      }));
      return {
        filename: "stork-photos-manifest.json",
        mime: "application/json",
        body: JSON.stringify({ count: manifest.length, photos: manifest }, null, 2),
      };
    }
    if (data.format === "geojson") {
      const geo = {
        type: "FeatureCollection",
        features: rows.map((r) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [Number(r.longitude), Number(r.latitude)] },
          properties: r,
        })),
      };
      return { filename: "stork-edit.geojson", mime: "application/geo+json", body: JSON.stringify(geo) };
    }
    const header = columns.join(",");
    const lines = rows.map((r) => columns.map((c) => csvEscape(r[c])).join(","));
    const body = "\uFEFF" + [header, ...lines].join("\n");
    return { filename: "stork-edit.csv", mime: "text/csv;charset=utf-8", body };
  });
