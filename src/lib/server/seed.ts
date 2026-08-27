import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Sql } from "@/lib/db";

type SeedPhoto = Record<string, unknown>;
type SeedIndividual = {
  id: string;
  ring?: string | null;
  sex?: string | null;
  site?: string | null;
  name?: string | null;
};
type GpsMap = Record<string, Array<{ t: string; lat: number; lon: number }>>;

const globalRef = globalThis as typeof globalThis & {
  __storkSeedPromiseV2__?: Promise<{ seeded: boolean; photos?: number; individuals?: number }>;
};

async function readSeed<T>(filename: string): Promise<T> {
  const candidates = [
    join(process.cwd(), "src/data", filename),
    join(process.cwd(), "data", filename),
    join(process.cwd(), "data", `seed-${filename}`),
  ];
  let lastError: unknown;
  for (const path of candidates) {
    try {
      return JSON.parse(await readFile(path, "utf8")) as T;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Cannot read seed file ${filename}: ${String(lastError)}`);
}

function chunk<T>(items: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function str(v: unknown) {
  if (v == null || v === "") return null;
  return String(v);
}

function num(v: unknown) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function annotationTuple(photoId: number, p: SeedPhoto) {
  const status = str(p.work_status) ?? "unstarted";
  const analysed = str(p.analysed) ?? (status === "done" || status === "rejected" ? "yes" : "no");
  return {
    status,
    analysed,
    params: [
      photoId,
      status,
      analysed,
      str(p.quality_selected),
      str(p.pheno_period),
      str(p.residence),
      num(p.feather_perc),
      str(p.feather_occ),
      num(p.ciconia_num),
      str(p.env_desc_en),
      str(p.remarks),
      str(p.altitude),
      str(p.fly_ground),
      num(p.above_ground),
      num(p.height_class_100m),
      str(p.thermal_updraft),
      str(p.activity_class),
      str(p.agriculture_type),
      str(p.foraging_habitat_group),
      str(p.roost_site_group),
      str(p.period_day),
      str(p.artificial_lights),
      str(p.water_presence_class),
      num(p.spec1_abund),
      str(p.spec1_name),
      num(p.spec2_abund),
      str(p.spec2_name),
      Boolean(p.is_interesting),
    ],
  };
}

async function insertAnnotations(
  sql: Sql,
  group: SeedPhoto[],
  inserted: Array<{ id: number; filename: string }>,
) {
  const byFile = new Map(inserted.map((row) => [row.filename, row.id]));
  const aValues: string[] = [];
  const aParams: unknown[] = [];
  let j = 1;
  for (const p of group) {
    const filename = str(p.filename);
    const photoId = filename ? byFile.get(filename) : undefined;
    if (!photoId) continue;
    const tuple = annotationTuple(photoId, p);
    aValues.push(
      `($${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},$${j++},1)`,
    );
    aParams.push(...tuple.params);
  }
  if (!aValues.length) return;
  await sql.query(
    `insert into photo_annotations (
        photo_id, work_status, analysed, quality_selected, pheno_period, residence,
        feather_perc, feather_occ, ciconia_num, env_desc_en, remarks, altitude, fly_ground,
        above_ground, height_class_100m, thermal_updraft, activity_class, agriculture_type,
        foraging_habitat_group, roost_site_group, period_day, artificial_lights, water_presence_class,
        spec1_abund, spec1_name, spec2_abund, spec2_name, is_interesting, version
      ) values ${aValues.join(",")}
      on conflict (photo_id) do nothing`,
    aParams,
  );
}

async function insertOnePhoto(sql: Sql, p: SeedPhoto) {
  const birdId = str(p.bird_id);
  const filename = str(p.filename);
  if (!birdId || !filename) return;
  const inserted = await sql.query<{ id: number }>(
    `insert into photos (
        bird_id, filename, date_time, latitude, longitude, altitude_m, elevation_m, gps_time,
        address, country, close_city, geo_desc, photo_url, is_duplicate, needs_review
      ) values (
        $1,$2,$3::timestamptz,$4,$5,$6,$7,$8::timestamptz,$9,$10,$11,$12,$13,$14,$15
      )
      on conflict (filename) do update set latitude=excluded.latitude
      returning id`,
    [
      birdId,
      filename,
      str(p.date_time),
      num(p.latitude),
      num(p.longitude),
      num(p.altitude_m),
      num(p.elevation_m),
      str(p.gps_time),
      str(p.address),
      str(p.country),
      str(p.close_city),
      str(p.geo_desc),
      str(p.photo_url) ?? `https://raw.githubusercontent.com/jankowiakl/stork-log-photos/main/${filename}`,
      Boolean(p.is_duplicate),
      Boolean(p.needs_review),
    ],
  );
  const photoId = inserted[0]?.id;
  if (!photoId) return;
  const tuple = annotationTuple(photoId, p);
  await sql.query(
    `insert into photo_annotations (
        photo_id, work_status, analysed, quality_selected, pheno_period, residence,
        feather_perc, feather_occ, ciconia_num, env_desc_en, remarks, altitude, fly_ground,
        above_ground, height_class_100m, thermal_updraft, activity_class, agriculture_type,
        foraging_habitat_group, roost_site_group, period_day, artificial_lights, water_presence_class,
        spec1_abund, spec1_name, spec2_abund, spec2_name, is_interesting, version
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,1)
      on conflict (photo_id) do nothing`,
    tuple.params,
  );
}

async function seedOnce(sql: Sql) {
  const existing = await sql.query<{ n: number }>("select count(*)::int as n from photos");
  if ((existing[0]?.n ?? 0) >= 3100) {
    return { seeded: false, photos: existing[0]?.n ?? 0 };
  }

  const individuals = await readSeed<SeedIndividual[]>("individuals.json");
  const photos = await readSeed<SeedPhoto[]>("photos.json");
  const gps = await readSeed<GpsMap>("gps.json");

  for (const group of chunk(individuals, 50)) {
    const values: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    for (const bird of group) {
      values.push(`($${i++},$${i++},$${i++},$${i++},$${i++})`);
      params.push(bird.id, bird.ring ?? null, bird.sex ?? null, bird.site ?? null, bird.name ?? null);
    }
    await sql.query(
      `insert into individuals (id, ring, sex, site, display_name) values ${values.join(",")}
       on conflict (id) do nothing`,
      params,
    );
  }

  for (const [birdId, points] of Object.entries(gps)) {
    await sql.query(
      `insert into individuals (id, display_name) values ($1,$2) on conflict (id) do nothing`,
      [birdId, birdId],
    );
    await sql.query(
      `insert into gps_tracks (bird_id, point_count, points) values ($1,$2,$3::jsonb)
       on conflict (bird_id) do update set point_count=excluded.point_count, points=excluded.points`,
      [birdId, points.length, JSON.stringify(points)],
    );
  }

  for (const group of chunk(photos, 60)) {
    const values: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    for (const p of group) {
      const birdId = str(p.bird_id);
      const filename = str(p.filename);
      if (!birdId || !filename) continue;
      values.push(
        `($${i++},$${i++},$${i++}::timestamptz,$${i++},$${i++},$${i++},$${i++},$${i++}::timestamptz,$${i++},$${i++},$${i++},$${i++},$${i++},$${i++},$${i++})`,
      );
      params.push(
        birdId,
        filename,
        str(p.date_time),
        num(p.latitude),
        num(p.longitude),
        num(p.altitude_m),
        num(p.elevation_m),
        str(p.gps_time),
        str(p.address),
        str(p.country),
        str(p.close_city),
        str(p.geo_desc),
        str(p.photo_url) ?? `https://raw.githubusercontent.com/jankowiakl/stork-log-photos/main/${filename}`,
        Boolean(p.is_duplicate),
        Boolean(p.needs_review),
      );
    }
    if (!values.length) continue;
    try {
      const inserted = await sql.query<{ id: number; filename: string }>(
        `insert into photos (
            bird_id, filename, date_time, latitude, longitude, altitude_m, elevation_m, gps_time,
            address, country, close_city, geo_desc, photo_url, is_duplicate, needs_review
          ) values ${values.join(",")}
          on conflict (filename) do update set latitude=excluded.latitude
          returning id, filename`,
        params,
      );
      await insertAnnotations(sql, group, inserted);
    } catch (error) {
      console.warn("seed batch failed, falling back to row inserts", error);
      for (const p of group) {
        await insertOnePhoto(sql, p);
      }
    }
  }

  await sql.query(
    `insert into app_meta (key, value) values ('seeded','1')
     on conflict (key) do update set value='1', updated_at=now()`,
  );

  const count = await sql.query<{ n: number }>("select count(*)::int as n from photos");
  return { seeded: true, photos: count[0]?.n ?? 0, individuals: individuals.length };
}

export async function ensureSeed(sql: Sql) {
  const existing = await sql.query<{ n: number }>("select count(*)::int as n from photos");
  if ((existing[0]?.n ?? 0) >= 3100) {
    return { seeded: false, photos: existing[0]?.n ?? 0 };
  }
  if (!globalRef.__storkSeedPromiseV2__) {
    globalRef.__storkSeedPromiseV2__ = seedOnce(sql).catch((error) => {
      globalRef.__storkSeedPromiseV2__ = undefined;
      throw error;
    });
  }
  return globalRef.__storkSeedPromiseV2__;
}
