-- WeatherFlare Database Schema
-- Supabase (Postgres) — created April 2026
-- Project: jaknwqbzyccwebzpgyde

-- ============================================================
-- 1. PROFILES — extends Supabase auth.users
-- ============================================================
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  display_name  text,
  year_of_birth smallint,
  gender        text check (gender in ('male','female','non-binary','prefer-not-to-say')),
  ethnicity     text,
  skin_tone     smallint check (skin_tone between 1 and 6),  -- Fitzpatrick scale
  location_lat  double precision,
  location_lon  double precision,
  location_name text,
  country_code  text default 'GB',
  unit_system   text default 'metric' check (unit_system in ('metric','imperial')),
  accepted_tos  boolean default false,
  accepted_pp   boolean default false,
  is_active     boolean default true,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

alter table public.profiles enable row level security;
create policy "Users can view own profile"   on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 2. CONDITIONS — reference list + user selections
-- ============================================================
create table public.conditions (
  id          serial primary key,
  slug        text unique not null,       -- e.g. 'asthma', 'migraine'
  name        text not null,              -- e.g. 'Asthma'
  description text,
  category    text,                       -- e.g. 'respiratory', 'neurological', 'musculoskeletal'
  is_core     boolean default false,      -- true for the 4 EIP conditions
  created_at  timestamptz default now()
);

-- Seed the core conditions
insert into public.conditions (slug, name, category, is_core) values
  ('asthma',          'Asthma',                'respiratory',      true),
  ('migraine',        'Migraine',              'neurological',     true),
  ('ehlers-danlos',   'Ehlers-Danlos Syndrome','musculoskeletal',  true),
  ('fibromyalgia',    'Fibromyalgia',          'musculoskeletal',  true),
  ('sad',             'Seasonal Affective Disorder', 'mental-health', false),
  ('pollen-allergy',  'Pollen Allergy',        'respiratory',      false),
  ('general',         'General',               'general',          false);

-- User ↔ condition link
create table public.user_conditions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  condition_id integer not null references public.conditions(id),
  added_at     timestamptz default now(),
  unique(user_id, condition_id)
);

alter table public.user_conditions enable row level security;
create policy "Users manage own conditions" on public.user_conditions
  for all using (auth.uid() = user_id);

-- ============================================================
-- 3. SYMPTOMS — reference list + user selections
-- ============================================================
create table public.symptoms (
  id           serial primary key,
  name         text not null,
  condition_id integer references public.conditions(id),  -- null = applies to all
  is_default   boolean default true,
  created_at   timestamptz default now()
);

-- Seed default symptoms (matching existing DEFAULT_SYMPTOMS)
insert into public.symptoms (name, condition_id, is_default) values
  ('Wheezing',        1, true), ('Shortness of breath', 1, true),
  ('Chest tightness',  1, true), ('Coughing',           1, true),
  ('Headache',         2, true), ('Nausea',             2, true),
  ('Light sensitivity', 2, true), ('Aura',              2, true),
  ('Joint pain',       3, true), ('Fatigue',            3, true),
  ('Skin sensitivity',  3, true), ('Subluxation',       3, true),
  ('Widespread pain',   4, true), ('Fatigue',           4, true),
  ('Brain fog',        4, true), ('Sleep disturbance',  4, true),
  ('Low mood',         5, true), ('Fatigue',            5, true),
  ('Sleep changes',    5, true), ('Appetite changes',   5, true),
  ('Sneezing',        6, true), ('Itchy eyes',         6, true),
  ('Runny nose',       6, true), ('Congestion',        6, true);

create table public.user_symptoms (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  symptom_id  integer not null references public.symptoms(id),
  added_at    timestamptz default now(),
  unique(user_id, symptom_id)
);

alter table public.user_symptoms enable row level security;
create policy "Users manage own symptoms" on public.user_symptoms
  for all using (auth.uid() = user_id);

-- ============================================================
-- 4. BODY AREAS — reference list + user selections
-- ============================================================
create table public.body_areas (
  id    serial primary key,
  slug  text unique not null,   -- e.g. 'left-knee', 'head-front'
  name  text not null,
  side  text check (side in ('left','right','center','both'))
);

create table public.user_symptom_body_areas (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  user_symptom_id uuid not null references public.user_symptoms(id) on delete cascade,
  body_area_id   integer not null references public.body_areas(id),
  unique(user_symptom_id, body_area_id)
);

alter table public.user_symptom_body_areas enable row level security;
create policy "Users manage own body areas" on public.user_symptom_body_areas
  for all using (auth.uid() = user_id);

-- ============================================================
-- 5. MEDICATIONS
-- ============================================================
create table public.medications (
  id             serial primary key,
  name           text not null,
  dm_d_code      text,                  -- NHS dm+d code when available
  condition_id   integer references public.conditions(id),
  causes_photosensitivity boolean default false,
  created_at     timestamptz default now()
);

create table public.user_medications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  medication_id  integer not null references public.medications(id),
  doses_per_day  smallint,              -- null = 'as needed'
  as_needed      boolean default false,
  added_at       timestamptz default now(),
  removed_at     timestamptz,           -- soft delete
  unique(user_id, medication_id)
);

alter table public.user_medications enable row level security;
create policy "Users manage own medications" on public.user_medications
  for all using (auth.uid() = user_id);

-- ============================================================
-- 6. SYMPTOM TRACKING — daily entries
-- ============================================================
create table public.symptom_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  tracked_date  date not null,
  symptom_id    integer not null references public.symptoms(id),
  severity      text not null check (severity in ('good','bearable','tricky')),
  notes         text,
  created_at    timestamptz default now(),
  unique(user_id, tracked_date, symptom_id)
);

alter table public.symptom_entries enable row level security;
create policy "Users manage own entries" on public.symptom_entries
  for all using (auth.uid() = user_id);

-- Body areas affected per entry
create table public.symptom_entry_body_areas (
  id              uuid primary key default gen_random_uuid(),
  entry_id        uuid not null references public.symptom_entries(id) on delete cascade,
  body_area_id    integer not null references public.body_areas(id),
  unique(entry_id, body_area_id)
);

alter table public.symptom_entry_body_areas enable row level security;
create policy "Users manage own entry areas" on public.symptom_entry_body_areas
  for all using (
    exists (
      select 1 from public.symptom_entries e
      where e.id = entry_id and e.user_id = auth.uid()
    )
  );

-- ============================================================
-- 7. WEATHER SNAPSHOTS — stored with each tracking day
-- ============================================================
create table public.weather_snapshots (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  snapshot_date   date not null,
  location_lat    double precision,
  location_lon    double precision,
  temperature     real,
  feels_like      real,
  humidity        smallint,
  pressure        real,
  wind_speed      real,
  uv_index        real,
  aqi             smallint,
  precipitation   real,
  cloud_cover     smallint,
  daylight_hours  real,
  weather_code    smallint,
  raw_data        jsonb,                -- full API response for future analysis
  created_at      timestamptz default now(),
  unique(user_id, snapshot_date)
);

alter table public.weather_snapshots enable row level security;
create policy "Users manage own weather data" on public.weather_snapshots
  for all using (auth.uid() = user_id);

-- ============================================================
-- 8. NOTIFICATION PREFERENCES
-- ============================================================
create table public.notification_preferences (
  user_id                   uuid primary key references public.profiles(id) on delete cascade,
  daily_weather             boolean default true,
  weather_updates           boolean default true,
  symptom_reminder          boolean default true,
  symptom_reminder_time     time default '20:00',
  monthly_report            boolean default true,
  three_day_nudge           boolean default true,
  fcm_token                 text,      -- Firebase Cloud Messaging device token
  updated_at                timestamptz default now()
);

alter table public.notification_preferences enable row level security;
create policy "Users manage own notifications" on public.notification_preferences
  for all using (auth.uid() = user_id);

-- ============================================================
-- 9. INSIGHTS — monthly generated reports
-- ============================================================
create table public.insight_reports (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  report_type   text not null check (report_type in ('monthly','yearly')),
  period_start  date not null,
  period_end    date not null,
  report_data   jsonb not null,         -- structured report content
  generated_at  timestamptz default now()
);

alter table public.insight_reports enable row level security;
create policy "Users view own reports" on public.insight_reports
  for select using (auth.uid() = user_id);

-- ============================================================
-- 10. AGGREGATED INSIGHTS — anonymised, for third parties
-- ============================================================
create table public.aggregated_snapshots (
  id              uuid primary key default gen_random_uuid(),
  snapshot_date   date not null,
  region          text,                  -- e.g. 'South East England'
  condition_slug  text,
  age_bracket     text,                  -- e.g. '25-34'
  gender          text,
  user_count      integer not null,
  avg_severity    real,                  -- 1=good, 2=bearable, 3=tricky
  avg_temperature real,
  avg_humidity    real,
  avg_pressure    real,
  avg_wind        real,
  avg_uv          real,
  avg_aqi         real,
  created_at      timestamptz default now()
);

-- No RLS — this is anonymised aggregate data, accessed by admin/API
-- Access controlled at application level

-- ============================================================
-- 11. INDEXES for performance
-- ============================================================
create index idx_symptom_entries_user_date   on public.symptom_entries(user_id, tracked_date);
create index idx_weather_snapshots_user_date on public.weather_snapshots(user_id, snapshot_date);
create index idx_user_conditions_user        on public.user_conditions(user_id);
create index idx_user_medications_user       on public.user_medications(user_id);
create index idx_aggregated_date_condition   on public.aggregated_snapshots(snapshot_date, condition_slug);

-- ============================================================
-- 12. UPDATED_AT trigger
-- ============================================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger notification_prefs_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();
