import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import type { GpsPoint, Individual, PhotoRecord, PhotoSummary, WorkStatus } from "@/lib/types";
import type { AnnotationValues } from "@/lib/types";

function asNum(v: unknown) {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function emptyAnnotation(): AnnotationValues {
  return {
    quality_selected: null,
    pheno_period: null,
    residence: null,
    feather_perc: null,
    feather_occ: null,
    ciconia_num: null,
    env_desc_en: null,
    remarks: null,
    altitude: null,
    fly_ground: null,
    above_ground: null,
    height_class_100m: null,
    thermal_updraft: null,
    activity_class: null,
    agriculture_type: null,
    foraging_habitat_group: null,
    roost_site_group: null,
    period_day: null,
    artificial_lights: null,
    water_presence_class: null,
    spec1_abund: null,
    spec1_name: null,
    spec2_abund: null,
    spec2_name: null,
    elevation_m: null,
    is_interesting: false,
  };
}

async function runSeed(sql: Awaited<ReturnType<typeof getSql>>) {
  const { ensureSeed } = await import("./seed");
  await ensureSeed(sql);
}

function rowToRecord(r: Record<string, unknown>): PhotoRecord {
  const annotation: AnnotationValues = {
    ...emptyAnnotation(),
    quality_selected: (r.quality_selected as string) ?? null,
    pheno_period: (r.pheno_period as string) ?? null,
    residence: (r.residence as string) ?? null,
    feather_perc: asNum(r.feather_perc),
    feather_occ: (r.feather_occ as string) ?? null,
    ciconia_num: asNum(r.ciconia_num),
    env_desc_en: (r.env_desc_en as string) ?? null,
    remarks: (r.remarks as string) ?? null,
    altitude: (r.altitude as string) ?? null,
    fly_ground: (r.fly_ground as string) ?? null,
    above_ground: asNum(r.above_ground),
    height_class_100m: asNum(r.height_class_100m),
    thermal_updraft: (r.thermal_updraft as string) ?? null,
    activity_class: (r.activity_class as string) ?? null,
    agriculture_type: (r.agriculture_type as string) ?? null,
    foraging_habitat_group: (r.foraging_habitat_group as string) ?? null,
    roost_site_group: (r.roost_site_group as string) ?? null,
    period_day: (r.period_day as string) ?? null,
    artificial_lights: (r.artificial_lights as string) ?? null,
    water_presence_class: (r.water_presence_class as string) ?? null,
    spec1_abund: asNum(r.spec1_abund),
    spec1_name: (r.spec1_name as string) ?? null,
    spec2_abund: asNum(r.spec2_abund),
    spec2_name: (r.spec2_name as string) ?? null,
    elevation_m: asNum(r.elevation_m),
    is_interesting: Boolean(r.is_interesting),
  };
  return {
    id: Number(r.id),
    birdId: String(r.bird_id),
    filename: String(r.filename),
    dateTime: (r.date_time as string) ?? null,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    altitudeM: asNum(r.altitude_m),
    elevationM: asNum(r.elevation_m),
    gpsTime: (r.gps_time as string) ?? null,
    photoUrl: String(r.photo_url),
    workStatus: ((r.work_status as WorkStatus) ?? "unstarted") as WorkStatus,
    analysed: (r.analysed as string) ?? null,
    qualitySelected: (r.quality_selected as string) ?? null,
    isInteresting: Boolean(r.is_interesting),
    isDuplicate: Boolean(r.is_duplicate),
    needsReview: Boolean(r.needs_review),
    address: (r.address as string) ?? null,
    country: (r.country as string) ?? null,
    close_city: (r.close_city as string) ?? null,
    geo_desc: (r.geo_desc as string) ?? null,
    version: Number(r.version ?? 1),
    annotation,
  };
}

async function loadPhotoRecord(photoId: number): Promise<PhotoRecord | null> {
  const sql = await getSql();
  await runSeed(sql);
  const rows = await sql.query<Record<string, unknown>>(
    `select p.*, p.date_time::text as date_time, p.gps_time::text as gps_time,
            a.work_status, a.analysed, a.quality_selected, a.pheno_period, a.residence,
            a.feather_perc, a.feather_occ, a.ciconia_num, a.env_desc_en, a.remarks, a.altitude,
            a.fly_ground, a.above_ground, a.height_class_100m, a.thermal_updraft, a.activity_class,
            a.agriculture_type, a.foraging_habitat_group, a.roost_site_group, a.period_day,
            a.artificial_lights, a.water_presence_class, a.spec1_abund, a.spec1_name,
            a.spec2_abund, a.spec2_name, a.is_interesting, a.version, a.updated_by, a.updated_at::text as updated_at
       from photos p
       left join photo_annotations a on a.photo_id = p.id
      where p.id = $1`,
    [photoId],
  );
  const r = rows[0];
  if (!r) return null;
  return rowToRecord(r);
}

export const listIndividuals = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await getSql();
  await runSeed(sql);
  const rows = await sql.query<{
    id: string;
    ring: string | null;
    sex: string | null;
    site: string | null;
    display_name: string | null;
    photo_count: number;
    done_count: number;
    draft_count: number;
    unstarted_count: number;
    rejected_count: number;
    interesting_count: number;
  }>(`
    select i.id, i.ring, i.sex, i.site, i.display_name,
      count(p.id)::int as photo_count,
      count(p.id) filter (where a.work_status='done')::int as done_count,
      count(p.id) filter (where a.work_status='draft')::int as draft_count,
      count(p.id) filter (where coalesce(a.work_status,'unstarted')='unstarted')::int as unstarted_count,
      count(p.id) filter (where a.work_status='rejected')::int as rejected_count,
      count(p.id) filter (where a.is_interesting)::int as interesting_count
    from individuals i
    left join photos p on p.bird_id = i.id
    left join photo_annotations a on a.photo_id = p.id
    group by i.id
    having count(p.id) > 0
    order by i.id
  `);
  return rows.map(
    (r): Individual => ({
      id: r.id,
      ring: r.ring,
      sex: r.sex,
      site: r.site,
      displayName: r.display_name,
      photoCount: r.photo_count,
      doneCount: r.done_count,
      draftCount: r.draft_count,
      unstartedCount: r.unstarted_count,
      rejectedCount: r.rejected_count,
      interestingCount: r.interesting_count,
    }),
  );
});

export const getBirdTrack = createServerFn({ method: "GET" })
  .validator((input: { birdId: string }) => z.object({ birdId: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const sql = await getSql();
    await runSeed(sql);
    const photos = await sql.query<{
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
    }>(
      `select p.id, p.bird_id, p.filename, p.date_time::text as date_time, p.latitude, p.longitude,
              p.altitude_m, p.elevation_m, p.gps_time::text as gps_time, p.photo_url,
              coalesce(a.work_status,'unstarted') as work_status, a.analysed, a.quality_selected,
              coalesce(a.is_interesting,false) as is_interesting, p.is_duplicate, p.needs_review
         from photos p
         left join photo_annotations a on a.photo_id = p.id
        where p.bird_id = $1
        order by p.date_time asc, p.filename asc`,
      [data.birdId],
    );
    const gpsRow = await sql.query<{ points: unknown; point_count: number }>(
      `select points, point_count from gps_tracks where bird_id=$1`,
      [data.birdId],
    );
    let gps: GpsPoint[] = [];
    const raw = gpsRow[0]?.points;
    if (Array.isArray(raw)) gps = raw as GpsPoint[];
    else if (typeof raw === "string") {
      try {
        gps = JSON.parse(raw) as GpsPoint[];
      } catch {
        gps = [];
      }
    }
    const track: PhotoSummary[] = photos.map((p) => ({
      id: p.id,
      birdId: p.bird_id,
      filename: p.filename,
      dateTime: p.date_time,
      latitude: Number(p.latitude),
      longitude: Number(p.longitude),
      altitudeM: asNum(p.altitude_m),
      elevationM: asNum(p.elevation_m),
      gpsTime: p.gps_time,
      photoUrl: p.photo_url,
      workStatus: p.work_status,
      analysed: p.analysed,
      qualitySelected: p.quality_selected,
      isInteresting: Boolean(p.is_interesting),
      isDuplicate: Boolean(p.is_duplicate),
      needsReview: Boolean(p.needs_review),
    }));
    return { track, gps, gpsCount: gpsRow[0]?.point_count ?? gps.length };
  });

export const getPhotoRecord = createServerFn({ method: "GET" })
  .validator((input: { photoId: number }) => z.object({ photoId: z.number().int() }).parse(input))
  .handler(async ({ data }): Promise<PhotoRecord | null> => loadPhotoRecord(data.photoId));
