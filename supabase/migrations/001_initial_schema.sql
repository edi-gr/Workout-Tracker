-- Workout Tracker Schema

create table if not exists exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('push','pull','legs','core','cardio','olympic','arms','shoulders','full_body')),
  type text not null check (type in ('weighted','bodyweight','bodyweight_weighted','cardio')),
  primary_muscle text not null,
  secondary_muscles jsonb default '[]',
  instructions text,
  is_custom boolean default false,
  created_at timestamptz default now()
);

create table if not exists routines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists routine_exercises (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid references routines(id) on delete cascade,
  exercise_id uuid references exercises(id),
  "order" integer not null default 0,
  default_sets integer not null default 3
);

create table if not exists workouts (
  id uuid primary key default gen_random_uuid(),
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

create table if not exists workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid references workouts(id) on delete cascade,
  exercise_id uuid references exercises(id),
  "order" integer not null default 0
);

create table if not exists sets (
  id uuid primary key default gen_random_uuid(),
  workout_exercise_id uuid references workout_exercises(id) on delete cascade,
  set_number integer not null,
  reps integer not null default 0,
  weight_kg numeric(6,2) not null default 0,
  effort integer check (effort between 1 and 10),
  is_completed boolean default false
);

create table if not exists body_measurements (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  weight_kg numeric(5,2) not null,
  notes text,
  created_at timestamptz default now()
);

create table if not exists personal_records (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid references exercises(id),
  record_type text not null check (record_type in ('max_weight','max_reps','max_volume','max_1rm')),
  value numeric(10,2) not null,
  achieved_at timestamptz default now(),
  workout_id uuid references workouts(id),
  unique(exercise_id, record_type)
);

-- Indexes
create index if not exists idx_workouts_date on workouts(date desc);
create index if not exists idx_workout_exercises_workout on workout_exercises(workout_id);
create index if not exists idx_sets_workout_exercise on sets(workout_exercise_id);
create index if not exists idx_personal_records_exercise on personal_records(exercise_id);
create index if not exists idx_body_measurements_date on body_measurements(date desc);
create index if not exists idx_routine_exercises_routine on routine_exercises(routine_id);

-- Enable RLS (but allow all for single user)
alter table exercises enable row level security;
alter table routines enable row level security;
alter table routine_exercises enable row level security;
alter table workouts enable row level security;
alter table workout_exercises enable row level security;
alter table sets enable row level security;
alter table body_measurements enable row level security;
alter table personal_records enable row level security;

-- Permissive policies for single-user setup
create policy "Allow all on exercises" on exercises for all using (true) with check (true);
create policy "Allow all on routines" on routines for all using (true) with check (true);
create policy "Allow all on routine_exercises" on routine_exercises for all using (true) with check (true);
create policy "Allow all on workouts" on workouts for all using (true) with check (true);
create policy "Allow all on workout_exercises" on workout_exercises for all using (true) with check (true);
create policy "Allow all on sets" on sets for all using (true) with check (true);
create policy "Allow all on body_measurements" on body_measurements for all using (true) with check (true);
create policy "Allow all on personal_records" on personal_records for all using (true) with check (true);
