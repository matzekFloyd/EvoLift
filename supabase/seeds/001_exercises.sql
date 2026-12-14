-- Seed exercise catalog base rows.
-- Must run before translation seeds.
-- Strength rows need a primary muscle area. secondary_muscle_area is optional and must differ.
-- Cardio rows have no muscle area. This file is one statement: supabase db query cannot run two.

with exercise_seed(slug, primary_muscle_area, secondary_muscle_area) as (
  values
  ('arnold-press', 'shoulders', 'triceps'),
  ('assisted-dip', 'chest', 'triceps'),
  ('assisted-pull-up', 'back', 'biceps'),
  ('back-extension', 'back', 'glutes'),
  ('back-squat', 'quads', 'glutes'),
  ('barbell-bench-press', 'chest', 'triceps'),
  ('barbell-bent-over-row', 'back', 'biceps'),
  ('barbell-curl', 'biceps', null),
  ('barbell-hip-thrust', 'glutes', 'hamstrings'),
  ('barbell-incline-press', 'chest', 'triceps'),
  ('barbell-romanian-deadlift', 'hamstrings', 'glutes'),
  ('bent-over-reverse-dumbbell-flye', 'shoulders', null),
  ('bicycle-crunch', 'core', null),
  ('bulgarian-split-squat', 'quads', 'glutes'),
  ('cable-crunch', 'core', null),
  ('cable-curl', 'biceps', null),
  ('cable-flye', 'chest', null),
  ('cable-lateral-raise', 'shoulders', null),
  ('cable-pull-through', 'glutes', 'hamstrings'),
  ('cable-reverse-flye', 'shoulders', null),
  ('cable-seated-row', 'back', 'biceps'),
  ('cable-tricep-kickback', 'triceps', null),
  ('cable-tricep-pushdown', 'triceps', null),
  ('chest-supported-row', 'back', 'biceps'),
  ('chest-supported-t-bar-row', 'back', 'biceps'),
  ('chin-up', 'back', 'biceps'),
  ('close-grip-bench-press', 'triceps', 'chest'),
  ('crunch', 'core', null),
  ('deadlift', 'hamstrings', 'back'),
  ('dip', 'chest', 'triceps'),
  ('dumbbell-bench-press', 'chest', 'triceps'),
  ('dumbbell-floor-press', 'chest', 'triceps'),
  ('dumbbell-flye', 'chest', null),
  ('dumbbell-incline-press', 'chest', 'triceps'),
  ('dumbbell-lateral-raise', 'shoulders', null),
  ('dumbbell-overhead-press', 'shoulders', 'triceps'),
  ('dumbbell-romanian-deadlift', 'hamstrings', 'glutes'),
  ('dumbbell-row', 'back', 'biceps'),
  ('dumbbell-seated-shoulder-press', 'shoulders', 'triceps'),
  ('dumbbell-single-leg-hip-thrust', 'glutes', 'hamstrings'),
  ('dumbbell-skull-crusher', 'triceps', null),
  ('dumbbell-supinated-curl', 'biceps', null),
  ('dumbbell-walking-lunge', 'quads', 'glutes'),
  ('ez-bar-curl', 'biceps', null),
  ('front-squat', 'quads', 'glutes'),
  ('glute-bridge', 'glutes', 'hamstrings'),
  ('goblet-squat', 'quads', 'glutes'),
  ('hack-squat', 'quads', 'glutes'),
  ('hammer-curl', 'biceps', null),
  ('hanging-leg-raise', 'core', null),
  ('lat-pulldown', 'back', 'biceps'),
  ('leg-extension', 'quads', null),
  ('leg-press', 'quads', 'glutes'),
  ('lying-leg-curl', 'hamstrings', null),
  ('machine-chest-press', 'chest', 'triceps'),
  ('machine-incline-chest-press', 'chest', 'triceps'),
  ('machine-lateral-raise', 'shoulders', null),
  ('machine-seated-hip-abduction', 'glutes', null),
  ('machine-shoulder-press', 'shoulders', 'triceps'),
  ('neutral-grip-pulldown', 'back', 'biceps'),
  ('overhead-press', 'shoulders', 'triceps'),
  ('pallof-press', 'core', null),
  ('pec-deck', 'chest', null),
  ('plank', 'core', null),
  ('plate-loaded-belt-squat', 'quads', 'glutes'),
  ('plate-loaded-biceps-curl', 'biceps', null),
  ('plate-loaded-chest-press', 'chest', 'triceps'),
  ('plate-loaded-chest-supported-row', 'back', 'biceps'),
  ('plate-loaded-chest-supported-t-bar-row', 'back', 'biceps'),
  ('plate-loaded-decline-chest-press', 'chest', 'triceps'),
  ('plate-loaded-dip', 'chest', 'triceps'),
  ('plate-loaded-hack-squat', 'quads', 'glutes'),
  ('plate-loaded-high-row', 'back', 'biceps'),
  ('plate-loaded-hip-thrust', 'glutes', 'hamstrings'),
  ('plate-loaded-incline-chest-press', 'chest', 'triceps'),
  ('plate-loaded-lat-pulldown', 'back', 'biceps'),
  ('plate-loaded-leg-press', 'quads', 'glutes'),
  ('plate-loaded-low-row', 'back', 'biceps'),
  ('plate-loaded-pendulum-squat', 'quads', 'glutes'),
  ('plate-loaded-preacher-curl', 'biceps', null),
  ('plate-loaded-pullover', 'back', null),
  ('plate-loaded-seated-calf-raise', 'calves', null),
  ('plate-loaded-seated-row', 'back', 'biceps'),
  ('plate-loaded-shoulder-press', 'shoulders', 'triceps'),
  ('plate-loaded-shrug', 'back', null),
  ('plate-loaded-single-arm-lat-pulldown', 'back', 'biceps'),
  ('plate-loaded-standing-calf-raise', 'calves', null),
  ('plate-loaded-tibia-raise', 'calves', null),
  ('plate-loaded-v-squat', 'quads', 'glutes'),
  ('pull-up', 'back', 'biceps'),
  ('push-up', 'chest', 'triceps'),
  ('reverse-grip-lat-pulldown', 'back', 'biceps'),
  ('reverse-pec-deck', 'shoulders', null),
  ('seated-calf-raise', 'calves', null),
  ('seated-face-pull', 'shoulders', 'back'),
  ('seated-leg-curl', 'hamstrings', null),
  ('single-arm-cable-curl', 'biceps', null),
  ('single-arm-pulldown', 'back', 'biceps'),
  ('single-arm-rope-tricep-extension', 'triceps', null),
  ('single-leg-leg-extension', 'quads', null),
  ('single-leg-lying-leg-curl', 'hamstrings', null),
  ('standing-calf-raise', 'calves', null),
  ('sumo-deadlift', 'hamstrings', 'back'),
  ('trap-bar-deadlift', 'hamstrings', 'back')
),
cardio_seed(slug) as (
  values
  ('cross-trainer'),
  ('rower'),
  ('stationary-bike'),
  ('stepper'),
  ('treadmill')
),
upsert_strength as (
  insert into public.exercises (slug, primary_muscle_area, secondary_muscle_area)
  select
    slug,
    primary_muscle_area::public.muscle_area,
    secondary_muscle_area::public.muscle_area
  from exercise_seed
  on conflict (slug) do update
  set
    primary_muscle_area = excluded.primary_muscle_area,
    secondary_muscle_area = excluded.secondary_muscle_area
  returning slug
)
insert into public.exercises (slug, kind, primary_muscle_area, secondary_muscle_area)
select slug, 'cardio'::public.exercise_kind, null, null
from cardio_seed
where exists (select 1 from upsert_strength)
on conflict (slug) do update
set
  kind = excluded.kind,
  primary_muscle_area = excluded.primary_muscle_area,
  secondary_muscle_area = excluded.secondary_muscle_area;
