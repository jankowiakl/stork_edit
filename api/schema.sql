-- Stork Edit scientific catalog, annotations, GPS, access and audit.

create table if not exists individuals (
  id text primary key,
  ring text,
  sex text,
  site text,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists photos (
  id serial primary key,
  bird_id text not null references individuals(id),
  filename text not null,
  date_time timestamptz,
  latitude double precision,
  longitude double precision,
  altitude_m double precision,
  elevation_m double precision,
  gps_time timestamptz,
  address text,
  country text,
  close_city text,
  geo_desc text,
  photo_url text not null,
  is_duplicate boolean not null default false,
  needs_review boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists photos_filename_idx on photos (filename);
create index if not exists photos_bird_id_idx on photos (bird_id);
create index if not exists photos_date_time_idx on photos (date_time);

create table if not exists photo_annotations (
  photo_id integer primary key references photos(id) on delete cascade,
  work_status text not null default 'unstarted',
  analysed text,
  quality_selected text,
  pheno_period text,
  residence text,
  feather_perc double precision,
  feather_occ text,
  ciconia_num double precision,
  env_desc_en text,
  remarks text,
  altitude text,
  fly_ground text,
  above_ground double precision,
  height_class_100m double precision,
  thermal_updraft text,
  activity_class text,
  agriculture_type text,
  foraging_habitat_group text,
  roost_site_group text,
  period_day text,
  artificial_lights text,
  water_presence_class text,
  spec1_abund double precision,
  spec1_name text,
  spec2_abund double precision,
  spec2_name text,
  is_interesting boolean not null default false,
  version integer not null default 1,
  updated_by text,
  updated_at timestamptz not null default now()
);
create index if not exists photo_annotations_status_idx on photo_annotations (work_status);
create index if not exists photo_annotations_interesting_idx on photo_annotations (is_interesting);

create table if not exists annotation_history (
  id serial primary key,
  photo_id integer not null references photos(id) on delete cascade,
  user_id text,
  action text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists annotation_history_photo_idx on annotation_history (photo_id);

create table if not exists gps_tracks (
  bird_id text primary key references individuals(id) on delete cascade,
  point_count integer not null default 0,
  points jsonb not null default '[]'::jsonb
);

create table if not exists profiles (
  user_id text primary key,
  email text,
  name text,
  role text not null default 'annotator' check (role in ('admin','coordinator','annotator','viewer')),
  is_active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists user_individual_access (
  user_id text not null,
  individual_id text not null references individuals(id) on delete cascade,
  primary key (user_id, individual_id)
);

create table if not exists invites (
  id serial primary key,
  email text not null,
  name text,
  role text not null default 'annotator',
  individual_ids jsonb not null default '[]'::jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_user_id text
);

create table if not exists audit_log (
  id serial primary key,
  user_id text,
  action text not null,
  entity_type text not null,
  entity_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists app_meta (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

alter table profiles add column if not exists password_hash text;
