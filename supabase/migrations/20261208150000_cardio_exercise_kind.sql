-- Cardio is a catalog kind (issue #676). Existing exercises stay strength.
-- A cardio session exercise stores one duration entry instead of weight and reps sets.

create type public.exercise_kind as enum (
  'strength',
  'cardio'
);

alter table public.exercises
  add column kind public.exercise_kind not null default 'strength';

comment on column public.exercises.kind is
  'strength uses weight and reps. cardio uses one duration entry. Existing rows stay strength.';

alter table public.exercises
  alter column primary_muscle_area drop not null;

alter table public.exercises
  drop constraint exercises_secondary_muscle_area_differs_chk;

alter table public.exercises
  add constraint exercises_kind_muscle_areas_chk
  check (
    (
      kind = 'strength'
      and primary_muscle_area is not null
      and (
        secondary_muscle_area is null
        or secondary_muscle_area <> primary_muscle_area
      )
    )
    or (
      kind = 'cardio'
      and primary_muscle_area is null
      and secondary_muscle_area is null
    )
  );

create table public.workout_cardio_entries (
  session_exercise_id uuid primary key,
  duration_seconds integer not null,
  distance_meters numeric(8,2),
  rpe smallint,
  avg_heart_rate_bpm smallint,
  notes text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint workout_cardio_entries_session_exercise_id_fkey
    foreign key (session_exercise_id) references public.workout_session_exercises (id) on delete cascade,
  constraint workout_cardio_entries_duration_chk
    check (duration_seconds > 0 and duration_seconds <= 86400),
  constraint workout_cardio_entries_distance_chk
    check (
      distance_meters is null
      or (distance_meters > 0 and distance_meters <= 200000)
    ),
  constraint workout_cardio_entries_rpe_chk
    check (rpe is null or (rpe >= 1 and rpe <= 10)),
  constraint workout_cardio_entries_heart_rate_chk
    check (
      avg_heart_rate_bpm is null
      or (avg_heart_rate_bpm >= 30 and avg_heart_rate_bpm <= 250)
    ),
  constraint workout_cardio_entries_notes_chk
    check (
      notes is null
      or (length(trim(notes)) > 0 and length(notes) <= 500)
    )
);

comment on table public.workout_cardio_entries is
  'One cardio log per session exercise. Duration is required. Distance, RPE, average heart rate, and note are optional.';

comment on column public.workout_cardio_entries.duration_seconds is
  'How long the cardio block lasted. Required. At most 24 hours.';

comment on column public.workout_cardio_entries.distance_meters is
  'Optional distance in meters.';

comment on column public.workout_cardio_entries.rpe is
  'Optional effort from 1 to 10.';

comment on column public.workout_cardio_entries.avg_heart_rate_bpm is
  'Optional average heart rate in beats per minute.';

create trigger trg_workout_cardio_entries_set_updated_at
before update on public.workout_cardio_entries
for each row execute function public.set_updated_at();

create function public.session_exercise_kind(p_session_exercise_id uuid)
returns public.exercise_kind
language sql
stable
set search_path = public
as $$
  select e.kind
  from public.workout_session_exercises wse
  join public.exercises e on e.id = wse.exercise_id
  where wse.id = p_session_exercise_id
$$;

create function public.enforce_workout_set_exercise_kind()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  kind public.exercise_kind;
begin
  kind := public.session_exercise_kind(new.session_exercise_id);
  if kind = 'cardio' then
    raise exception 'Cardio exercises do not use weight and reps sets.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_workout_sets_exercise_kind
before insert or update on public.workout_sets
for each row execute function public.enforce_workout_set_exercise_kind();

create function public.enforce_cardio_entry_exercise_kind()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  kind public.exercise_kind;
begin
  kind := public.session_exercise_kind(new.session_exercise_id);
  if kind is distinct from 'cardio' then
    raise exception 'Cardio entries belong on cardio exercises.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_workout_cardio_entries_exercise_kind
before insert or update on public.workout_cardio_entries
for each row execute function public.enforce_cardio_entry_exercise_kind();

alter table public.workout_cardio_entries enable row level security;

create policy workout_cardio_entries_owner_all
on public.workout_cardio_entries
to authenticated
using (
  exists (
    select 1
    from public.workout_session_exercises wse
    join public.workout_sessions ws on ws.id = wse.session_id
    where wse.id = workout_cardio_entries.session_exercise_id
      and ws.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.workout_session_exercises wse
    join public.workout_sessions ws on ws.id = wse.session_id
    where wse.id = workout_cardio_entries.session_exercise_id
      and ws.user_id = auth.uid()
  )
);

grant all on table public.workout_cardio_entries to anon;
grant all on table public.workout_cardio_entries to authenticated;
grant all on table public.workout_cardio_entries to service_role;

grant execute on function public.session_exercise_kind(uuid) to authenticated;
grant execute on function public.session_exercise_kind(uuid) to service_role;
grant execute on function public.enforce_workout_set_exercise_kind() to authenticated;
grant execute on function public.enforce_workout_set_exercise_kind() to service_role;
grant execute on function public.enforce_cardio_entry_exercise_kind() to authenticated;
grant execute on function public.enforce_cardio_entry_exercise_kind() to service_role;

insert into public.exercises (slug, kind, primary_muscle_area, secondary_muscle_area)
values
  ('cross-trainer', 'cardio', null, null),
  ('rower', 'cardio', null, null),
  ('stationary-bike', 'cardio', null, null),
  ('stepper', 'cardio', null, null),
  ('treadmill', 'cardio', null, null)
on conflict (slug) do update
set
  kind = excluded.kind,
  primary_muscle_area = excluded.primary_muscle_area,
  secondary_muscle_area = excluded.secondary_muscle_area;

with translation_seed(slug, name_en, name_de) as (
  values
  ('cross-trainer', 'Cross Trainer', 'Crosstrainer'),
  ('rower', 'Rower', 'Rudergeraet'),
  ('stationary-bike', 'Stationary Bike', 'Heimtrainer'),
  ('stepper', 'Stepper', 'Stepper'),
  ('treadmill', 'Treadmill', 'Laufband')
),
expanded(slug, lang_code, name) as (
  select slug, 'en'::public.language_code, name_en from translation_seed
  union all
  select slug, 'de'::public.language_code, name_de from translation_seed
)
insert into public.exercise_translations (exercise_id, lang_code, name)
select e.id, expanded.lang_code, expanded.name
from expanded
join public.exercises e on e.slug = expanded.slug
on conflict (exercise_id, lang_code) do update
set name = excluded.name;
