import type { AnnotationValues, GpsPoint, Individual, PhotoRecord, PhotoSummary, WorkStatus } from "@/lib/types";
import { assetUrl } from "@/lib/spa-config";

type RawPhoto = Record<string, unknown>;

type Cache = {
  individuals: Individual[];
  photos: PhotoRecord[];
  gps: Record<string, GpsPoint[]>;
};

let cache: Promise<Cache> | null = null;

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function str(v: unknown): string | null {
  if (v == null || v === "") return null;
  return String(v);
}

function annotationFrom(p: RawPhoto): AnnotationValues {
  return {
    quality_selected: str(p.quality_selected),
    pheno_period: str(p.pheno_period),
    residence: str(p.residence),
    feather_perc: num(p.feather_perc),
    feather_occ: str(p.feather_occ),
    ciconia_num: num(p.ciconia_num),
    env_desc_en: str(p.env_desc_en),
    remarks: str(p.remarks),
    altitude: str(p.altitude),
    fly_ground: str(p.fly_ground),
    above_ground: num(p.above_ground),
    height_class_100m: num(p.height_class_100m),
    thermal_updraft: str(p.thermal_updraft),
    activity_class: str(p.activity_class),
    agriculture_type: str(p.agriculture_type),
    foraging_habitat_group: str(p.foraging_habitat_group),
    roost_site_group: str(p.roost_site_group),
    period_day: str(p.period_day),
    artificial_lights: str(p.artificial_lights),
    water_presence_class: str(p.water_presence_class),
    spec1_abund: num(p.spec1_abund),
    spec1_name: str(p.spec1_name),
    spec2_abund: num(p.spec2_abund),
    spec2_name: str(p.spec2_name),
    elevation_m: num(p.elevation_m),
    is_interesting: Boolean(p.is_interesting),
  };
}

function toRecord(p: RawPhoto, id: number): PhotoRecord {
  const workStatus = (str(p.work_status) || "unstarted") as WorkStatus;
  return {
    id,
    birdId: String(p.bird_id),
    filename: String(p.filename),
    dateTime: str(p.date_time),
    latitude: Number(p.latitude) || 0,
    longitude: Number(p.longitude) || 0,
    altitudeM: num(p.altitude_m),
    elevationM: num(p.elevation_m),
    gpsTime: str(p.gps_time),
    photoUrl: String(p.photo_url || ""),
    workStatus,
    analysed: workStatus === "done" || workStatus === "rejected" ? "yes" : "no",
    qualitySelected: str(p.quality_selected),
    isInteresting: Boolean(p.is_interesting),
    isDuplicate: Boolean(p.is_duplicate),
    needsReview: Boolean(p.needs_review),
    address: str(p.address),
    country: str(p.country),
    close_city: str(p.close_city),
    geo_desc: str(p.geo_desc),
    version: 1,
    annotation: annotationFrom(p),
  };
}

export function toSummary(r: PhotoRecord): PhotoSummary {
  return {
    id: r.id,
    birdId: r.birdId,
    filename: r.filename,
    dateTime: r.dateTime,
    latitude: r.latitude,
    longitude: r.longitude,
    altitudeM: r.altitudeM,
    elevationM: r.elevationM,
    gpsTime: r.gpsTime,
    photoUrl: r.photoUrl,
    workStatus: r.workStatus,
    analysed: r.analysed,
    qualitySelected: r.qualitySelected,
    isInteresting: r.isInteresting,
    isDuplicate: r.isDuplicate,
    needsReview: r.needsReview,
  };
}

export function loadCache(): Promise<Cache> {
  if (!cache) {
    cache = Promise.all([
      fetch(assetUrl("data/individuals.json")).then((r) => r.json()),
      fetch(assetUrl("data/photos.json")).then((r) => r.json()),
      fetch(assetUrl("data/gps.json")).then((r) => r.json()),
    ]).then(([inds, photos, gps]: [Record<string, unknown>[], RawPhoto[], Record<string, GpsPoint[]>]) => {
      const records = photos.map((p, i) => toRecord(p, i + 1));
      const byBird = new Map<string, PhotoRecord[]>();
      for (const rec of records) {
        const list = byBird.get(rec.birdId) ?? [];
        list.push(rec);
        byBird.set(rec.birdId, list);
      }
      const individuals: Individual[] = inds.map((row) => {
        const id = String(row.id);
        const list = byBird.get(id) ?? [];
        return {
          id,
          ring: str(row.ring),
          sex: str(row.sex),
          site: str(row.site),
          displayName: str(row.name ?? row.display_name),
          photoCount: list.length || Number(row.photo_count) || 0,
          doneCount: list.filter((p) => p.workStatus === "done").length,
          draftCount: list.filter((p) => p.workStatus === "draft").length,
          unstartedCount: list.filter((p) => p.workStatus === "unstarted").length,
          rejectedCount: list.filter((p) => p.workStatus === "rejected").length,
          interestingCount: list.filter((p) => p.isInteresting).length,
        };
      });
      return { individuals: individuals.filter((i) => i.photoCount > 0), photos: records, gps: gps || {} };
    });
  }
  return cache;
}
