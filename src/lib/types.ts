export type Role = "admin" | "coordinator" | "annotator" | "viewer";
export type WorkStatus = "unstarted" | "draft" | "done" | "rejected";
export type AppView = "preview" | "table" | "progress" | "admin" | "export";

export type Individual = {
  id: string;
  ring: string | null;
  sex: string | null;
  site: string | null;
  displayName: string | null;
  photoCount: number;
  doneCount: number;
  draftCount: number;
  unstartedCount: number;
  rejectedCount: number;
  interestingCount: number;
};

export type GpsPoint = { t: string | null; lat: number; lon: number };

export type PhotoSummary = {
  id: number;
  birdId: string;
  filename: string;
  dateTime: string | null;
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  elevationM: number | null;
  gpsTime: string | null;
  photoUrl: string;
  workStatus: WorkStatus;
  analysed: string | null;
  qualitySelected: string | null;
  isInteresting: boolean;
  isDuplicate: boolean;
  needsReview: boolean;
};

export type AnnotationValues = {
  quality_selected: string | null;
  pheno_period: string | null;
  residence: string | null;
  feather_perc: number | null;
  feather_occ: string | null;
  ciconia_num: number | null;
  env_desc_en: string | null;
  remarks: string | null;
  altitude: string | null;
  fly_ground: string | null;
  above_ground: number | null;
  height_class_100m: number | null;
  thermal_updraft: string | null;
  activity_class: string | null;
  agriculture_type: string | null;
  foraging_habitat_group: string | null;
  roost_site_group: string | null;
  period_day: string | null;
  artificial_lights: string | null;
  water_presence_class: string | null;
  spec1_abund: number | null;
  spec1_name: string | null;
  spec2_abund: number | null;
  spec2_name: string | null;
  elevation_m: number | null;
  is_interesting: boolean;
};

export type PhotoRecord = PhotoSummary & {
  address: string | null;
  country: string | null;
  close_city: string | null;
  geo_desc: string | null;
  version: number;
  workStatus: WorkStatus;
  analysed: string | null;
  annotation: AnnotationValues;
};

export type Profile = {
  userId: string;
  email: string | null;
  name: string | null;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  individualIds: string[];
};

export type TableRow = PhotoSummary & {
  ring: string | null;
  phenoPeriod: string | null;
  flyGround: string | null;
  activityClass: string | null;
  envDesc: string | null;
  remarks: string | null;
};

export type ProgressRow = Individual & {
  pct: number;
};
