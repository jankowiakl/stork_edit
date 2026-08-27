import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { applyConditional, derivedHeight, validateAnnotation, type AnnotationDraft } from "@/lib/annotation-schema";
import type { WorkStatus } from "@/lib/types";
import { audit, canEditBird, loadProfile } from "./access";
import { getPhotoRecord } from "./catalog";

const saveSchema = z.object({
  photoId: z.number().int(),
  expectedVersion: z.number().int().optional(),
  markDone: z.boolean(),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

export const saveAnnotation = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => saveSchema.parse(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const profile = await loadProfile(context.userId);
    const photo = await sql.query<{ id: number; bird_id: string; altitude_m: number | null; elevation_m: number | null }>(
      `select id, bird_id, altitude_m, elevation_m from photos where id=$1`,
      [data.photoId],
    );
    if (!photo[0]) throw new Error("Nie znaleziono zdjęcia.");
    if (!canEditBird(profile, photo[0].bird_id)) throw new Error("Brak uprawnień do tego osobnika.");

    const values = applyConditional(data.values as AnnotationDraft);
    const elevation = values.elevation_m == null || values.elevation_m === "" ? photo[0].elevation_m : Number(values.elevation_m);
    const height = derivedHeight(photo[0].altitude_m, elevation == null ? null : Number(elevation));
    values.above_ground = height.above;
    values.height_class_100m = height.heightClass;
    if (elevation != null && Number.isFinite(Number(elevation))) {
      await sql.query(`update photos set elevation_m=$2 where id=$1`, [data.photoId, Number(elevation)]);
    }

    const errors = validateAnnotation(values, data.markDone);
    if (errors.length) {
      return { ok: false as const, errors };
    }

    const current = await sql.query<{ version: number; work_status: string }>(
      `select version, work_status from photo_annotations where photo_id=$1`,
      [data.photoId],
    );
    if (data.expectedVersion != null && current[0] && current[0].version !== data.expectedVersion) {
      throw new Error("Rekord został zmieniony przez kogoś innego. Odśwież i zapisz ponownie.");
    }

    let workStatus: WorkStatus = "draft";
    let analysed = "no";
    if (values.quality_selected === "no") {
      workStatus = "rejected";
      analysed = data.markDone ? "yes" : "no";
    } else if (data.markDone) {
      workStatus = "done";
      analysed = "yes";
    } else if (current[0]?.work_status === "done") {
      workStatus = "done";
      analysed = "yes";
    }

    const n = (k: string) => {
      const v = values[k];
      if (v === "" || v == null) return null;
      if (typeof v === "boolean") return v ? "yes" : "no";
      return v;
    };

    await sql.query(
      `insert into photo_annotations (
          photo_id, work_status, analysed, quality_selected, pheno_period, residence,
          feather_perc, feather_occ, ciconia_num, env_desc_en, remarks, altitude, fly_ground,
          above_ground, height_class_100m, thermal_updraft, activity_class, agriculture_type,
          foraging_habitat_group, roost_site_group, period_day, artificial_lights, water_presence_class,
          spec1_abund, spec1_name, spec2_abund, spec2_name, is_interesting, version, updated_by, updated_at
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,1,$29,now()
        )
        on conflict (photo_id) do update set
          work_status=excluded.work_status,
          analysed=excluded.analysed,
          quality_selected=excluded.quality_selected,
          pheno_period=excluded.pheno_period,
          residence=excluded.residence,
          feather_perc=excluded.feather_perc,
          feather_occ=excluded.feather_occ,
          ciconia_num=excluded.ciconia_num,
          env_desc_en=excluded.env_desc_en,
          remarks=excluded.remarks,
          altitude=excluded.altitude,
          fly_ground=excluded.fly_ground,
          above_ground=excluded.above_ground,
          height_class_100m=excluded.height_class_100m,
          thermal_updraft=excluded.thermal_updraft,
          activity_class=excluded.activity_class,
          agriculture_type=excluded.agriculture_type,
          foraging_habitat_group=excluded.foraging_habitat_group,
          roost_site_group=excluded.roost_site_group,
          period_day=excluded.period_day,
          artificial_lights=excluded.artificial_lights,
          water_presence_class=excluded.water_presence_class,
          spec1_abund=excluded.spec1_abund,
          spec1_name=excluded.spec1_name,
          spec2_abund=excluded.spec2_abund,
          spec2_name=excluded.spec2_name,
          is_interesting=excluded.is_interesting,
          version=photo_annotations.version + 1,
          updated_by=excluded.updated_by,
          updated_at=now()`,
      [
        data.photoId,
        workStatus,
        analysed,
        n("quality_selected"),
        n("pheno_period"),
        n("residence"),
        n("feather_perc"),
        n("feather_occ"),
        n("ciconia_num"),
        n("env_desc_en"),
        n("remarks"),
        n("altitude"),
        n("fly_ground"),
        n("above_ground"),
        n("height_class_100m"),
        n("thermal_updraft"),
        n("activity_class"),
        n("agriculture_type"),
        n("foraging_habitat_group"),
        n("roost_site_group"),
        n("period_day"),
        n("artificial_lights"),
        n("water_presence_class"),
        n("spec1_abund"),
        n("spec1_name"),
        n("spec2_abund"),
        n("spec2_name"),
        Boolean(values.is_interesting),
        context.userId,
      ],
    );

    await sql.query(
      `insert into annotation_history (photo_id, user_id, action, payload)
       values ($1,$2,$3,$4::jsonb)`,
      [data.photoId, context.userId, data.markDone ? "save_done" : "save_draft", JSON.stringify(values)],
    );
    await audit(context.userId, data.markDone ? "annotation_done" : "annotation_draft", "photo", String(data.photoId), {
      birdId: photo[0].bird_id,
    });

    const record = await getPhotoRecord({ data: { photoId: data.photoId } });
    return { ok: true as const, record };
  });

export const nextUnstarted = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: { birdId?: string; afterPhotoId?: number }) =>
    z.object({ birdId: z.string().optional(), afterPhotoId: z.number().int().optional() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const profile = await loadProfile(context.userId);
    const params: unknown[] = [];
    let where = `coalesce(a.work_status,'unstarted') in ('unstarted','draft')`;
    if (data.birdId) {
      params.push(data.birdId);
      where += ` and p.bird_id = $${params.length}`;
      if (!canEditBird(profile, data.birdId) && profile.role === "annotator") {
        return { photoId: null as number | null };
      }
    } else if (profile.role === "annotator") {
      if (!profile.individualIds.length) return { photoId: null as number | null };
      params.push(profile.individualIds);
      where += ` and p.bird_id = any($${params.length}::text[])`;
    }
    const baseParams = [...params];
    const baseWhere = where;
    if (data.afterPhotoId) {
      const current = await sql.query<{ date_time: string | null; filename: string }>(
        `select date_time::text as date_time, filename from photos where id=$1`,
        [data.afterPhotoId],
      );
      if (current[0]) {
        params.push(current[0].date_time);
        params.push(current[0].filename);
        where += ` and (p.date_time, p.filename) > ($${params.length - 1}::timestamptz, $${params.length})`;
      }
    }
    const row = await sql.query<{ id: number }>(
      `select p.id from photos p
       left join photo_annotations a on a.photo_id=p.id
       where ${where}
       order by p.date_time asc, p.filename asc
       limit 1`,
      params,
    );
    if (row[0]) return { photoId: row[0].id };
    if (!data.afterPhotoId) return { photoId: null as number | null };
    const wrap = await sql.query<{ id: number }>(
      `select p.id from photos p
       left join photo_annotations a on a.photo_id=p.id
       where ${baseWhere}
       order by p.date_time asc, p.filename asc
       limit 1`,
      baseParams,
    );
    return { photoId: wrap[0]?.id ?? null };
  });
