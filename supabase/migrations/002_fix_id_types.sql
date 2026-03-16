-- Fix: change all ID columns from uuid to text
-- The app uses string IDs for exercises (ex_barbell_bench_press)
-- and crypto.randomUUID() strings for everything else.
-- Supabase uuid type rejects non-UUID strings.

-- Drop all existing tables (cascade removes FK deps)
drop table if exists sets cascade;
drop table if exists workout_exercises cascade;
drop table if exists routine_exercises cascade;
drop table if exists personal_records cascade;
drop table if exists body_measurements cascade;
drop table if exists workouts cascade;
drop table if exists routines cascade;
drop table if exists exercises cascade;

-- Recreate with text IDs
create table exercises (
  id text primary key,
  name text not null,
  category text not null,
  type text not null,
  primary_muscle text not null,
  secondary_muscles jsonb default '[]',
  instructions text,
  is_custom boolean default false,
  created_at timestamptz default now()
);

create table routines (
  id text primary key,
  name text not null,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table routine_exercises (
  id text primary key,
  routine_id text references routines(id) on delete cascade,
  exercise_id text references exercises(id),
  "order" integer not null default 0,
  default_sets integer not null default 3
);

create table workouts (
  id text primary key,
  date date not null default current_date,
  start_time timestamptz not null default now(),
  end_time timestamptz,
  duration_seconds integer,
  notes text,
  body_weight_kg numeric(5,2),
  photo_url text,
  overall_effort integer check (overall_effort between 1 and 10),
  created_at timestamptz default now()
);

create table workout_exercises (
  id text primary key,
  workout_id text references workouts(id) on delete cascade,
  exercise_id text references exercises(id),
  "order" integer not null default 0
);

create table sets (
  id text primary key,
  workout_exercise_id text references workout_exercises(id) on delete cascade,
  set_number integer not null,
  reps integer not null default 0,
  weight_kg numeric(6,2) not null default 0,
  effort integer check (effort between 1 and 10),
  is_completed boolean default false
);

create table body_measurements (
  id text primary key,
  date date not null,
  weight_kg numeric(5,2) not null,
  notes text,
  created_at timestamptz default now()
);

create table personal_records (
  id text primary key,
  exercise_id text references exercises(id),
  record_type text not null,
  value numeric(10,2) not null,
  achieved_at timestamptz default now(),
  workout_id text references workouts(id),
  unique(exercise_id, record_type)
);

-- Indexes
create index idx_workouts_date on workouts(date desc);
create index idx_workout_exercises_workout on workout_exercises(workout_id);
create index idx_sets_workout_exercise on sets(workout_exercise_id);
create index idx_personal_records_exercise on personal_records(exercise_id);
create index idx_body_measurements_date on body_measurements(date desc);
create index idx_routine_exercises_routine on routine_exercises(routine_id);

-- Enable RLS with permissive policies (single-user app)
alter table exercises enable row level security;
alter table routines enable row level security;
alter table routine_exercises enable row level security;
alter table workouts enable row level security;
alter table workout_exercises enable row level security;
alter table sets enable row level security;
alter table body_measurements enable row level security;
alter table personal_records enable row level security;

create policy "allow_all" on exercises for all using (true) with check (true);
create policy "allow_all" on routines for all using (true) with check (true);
create policy "allow_all" on routine_exercises for all using (true) with check (true);
create policy "allow_all" on workouts for all using (true) with check (true);
create policy "allow_all" on workout_exercises for all using (true) with check (true);
create policy "allow_all" on sets for all using (true) with check (true);
create policy "allow_all" on body_measurements for all using (true) with check (true);
create policy "allow_all" on personal_records for all using (true) with check (true);
