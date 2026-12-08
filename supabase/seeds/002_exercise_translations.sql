-- Seed localized exercise names.
-- Requires slugs from 001_exercises.sql.

with exercise_seed(slug, name_en, name_de) as (
  values
  ('arnold-press', 'Arnold Press', 'Arnold Press'),
  ('assisted-dip', 'Assisted Dip', 'Unterstuetzter Dip'),
  ('assisted-pull-up', 'Assisted Pull-Up', 'Unterstuetzter Klimmzug'),
  ('back-extension', 'Back Extension', 'Rueckenstrecker'),
  ('back-squat', 'Barbell Back Squat', 'Langhantel-Kniebeuge'),
  ('barbell-bench-press', 'Barbell Bench Press', 'Langhantel-Bankdruecken'),
  ('barbell-bent-over-row', 'Barbell Bent Over Row', 'Vorgebeugtes Langhantelrudern'),
  ('barbell-curl', 'Barbell Curl', 'Langhantel-Curl'),
  ('barbell-hip-thrust', 'Barbell Hip Thrust', 'Langhantel Hip Thrust'),
  ('barbell-incline-press', 'Barbell Incline Press', 'Langhantel-Schraegbankdruecken'),
  ('barbell-romanian-deadlift', 'Barbell Romanian Deadlift', 'Rumaenisches Langhantel-Kreuzheben'),
  ('bent-over-reverse-dumbbell-flye', 'Bent Over Reverse Dumbbell Flye', 'Vorgebeugtes Reverse Flye mit Kurzhanteln'),
  ('bicycle-crunch', 'Bicycle Crunch', 'Bicycle Crunch'),
  ('bulgarian-split-squat', 'Bulgarian Split Squat', 'Bulgarische Kniebeuge'),
  ('cable-crunch', 'Cable Crunch', 'Kabel-Crunch'),
  ('cable-curl', 'Cable Curl', 'Kabel-Curl'),
  ('cable-flye', 'Cable Flye', 'Kabel Flye'),
  ('cable-lateral-raise', 'Cable Lateral Raise', 'Seitheben am Kabel'),
  ('cable-pull-through', 'Cable Pull-Through', 'Kabel Pull-Through'),
  ('cable-reverse-flye', 'Cable Reverse Flye', 'Reverse Flye am Kabel'),
  ('cable-seated-row', 'Cable Seated Row', 'Sitzendes Kabelrudern'),
  ('cable-tricep-kickback', 'Cable Tricep Kickback', 'Trizeps Kickback am Kabel'),
  ('cable-tricep-pushdown', 'Cable Tricep Pushdown', 'Trizepsdruecken am Kabel'),
  ('chest-supported-row', 'Chest-Supported Row', 'Brustgestuetztes Rudern'),
  ('chest-supported-t-bar-row', 'Chest-Supported T-Bar Row', 'Brustgestuetztes T-Stangen-Rudern'),
  ('chin-up', 'Chin-Up', 'Klimmzug im Untergriff'),
  ('close-grip-bench-press', 'Barbell Close-Grip Bench Press', 'Enges Langhantel-Bankdruecken'),
  ('crunch', 'Crunch', 'Crunch'),
  ('deadlift', 'Barbell Deadlift', 'Langhantel-Kreuzheben'),
  ('dip', 'Dip', 'Dip'),
  ('dumbbell-bench-press', 'Dumbbell Bench Press', 'Kurzhantel-Bankdruecken'),
  ('dumbbell-floor-press', 'Dumbbell Floor Press', 'Kurzhantel-Bodendruecken'),
  ('dumbbell-flye', 'Dumbbell Flye', 'Kurzhantel-Flye'),
  ('dumbbell-incline-press', 'Dumbbell Incline Press', 'Kurzhantel-Schraegbankdruecken'),
  ('dumbbell-lateral-raise', 'Dumbbell Lateral Raise', 'Kurzhantel-Seitheben'),
  ('dumbbell-overhead-press', 'Dumbbell Overhead Press', 'Kurzhantel-Schulterdruecken'),
  ('dumbbell-romanian-deadlift', 'Dumbbell Romanian Deadlift', 'Rumaenisches Kurzhantel-Kreuzheben'),
  ('dumbbell-row', 'Dumbbell Row', 'Kurzhantelrudern'),
  ('dumbbell-seated-shoulder-press', 'Dumbbell Seated Shoulder Press', 'Sitzendes Kurzhantel-Schulterdruecken'),
  ('dumbbell-single-leg-hip-thrust', 'Dumbbell Single-Leg Hip Thrust', 'Einbeiniger Kurzhantel Hip Thrust'),
  ('dumbbell-skull-crusher', 'Dumbbell Skull Crusher', 'Kurzhantel Skull Crusher'),
  ('dumbbell-supinated-curl', 'Dumbbell Supinated Curl', 'Kurzhantel-Curl im Untergriff'),
  ('dumbbell-walking-lunge', 'Dumbbell Walking Lunge', 'Gehender Ausfallschritt mit Kurzhanteln'),
  ('ez-bar-curl', 'EZ Bar Curl', 'SZ-Curl'),
  ('front-squat', 'Barbell Front Squat', 'Frontkniebeuge'),
  ('glute-bridge', 'Glute Bridge', 'Glute Bridge'),
  ('goblet-squat', 'Goblet Squat', 'Kelchkniebeuge'),
  ('hack-squat', 'Hack Squat', 'Hack Squats'),
  ('hammer-curl', 'Hammer Curl', 'Hammer-Bizepscurl'),
  ('hanging-leg-raise', 'Hanging Leg Raise', 'Haengendes Beinheben'),
  ('lat-pulldown', 'Lat Pulldown', 'Latzug'),
  ('leg-extension', 'Leg Extension', 'Beinstrecker'),
  ('leg-press', 'Leg Press', 'Beinpresse'),
  ('lying-leg-curl', 'Lying Leg Curl', 'Liegender Beinbeuger'),
  ('machine-chest-press', 'Machine Chest Press', 'Brustpresse an der Maschine'),
  ('machine-incline-chest-press', 'Machine Incline Chest Press', 'Schraegbank-Brustpresse an der Maschine'),
  ('machine-lateral-raise', 'Machine Lateral Raise', 'Seitheben an der Maschine'),
  ('machine-seated-hip-abduction', 'Machine Seated Hip Abduction', 'Sitzende Hueftabduktion an der Maschine'),
  ('machine-shoulder-press', 'Machine Shoulder Press', 'Schulterdruecken an der Maschine'),
  ('neutral-grip-pulldown', 'Neutral-Grip Pulldown', 'Latzug im Neutralgriff'),
  ('overhead-press', 'Barbell Overhead Press', 'Langhantel-Schulterdruecken'),
  ('pallof-press', 'Pallof Press', 'Pallof Press'),
  ('pec-deck', 'Pec Deck', 'Butterfly'),
  ('plank', 'Plank', 'Unterarmstuetz'),
  ('plate-loaded-belt-squat', 'Plate-Loaded Belt Squat', 'Scheibengeladene Guertelkniebeuge'),
  ('plate-loaded-biceps-curl', 'Plate-Loaded Biceps Curl', 'Scheibengeladener Bizepscurl'),
  ('plate-loaded-chest-press', 'Plate-Loaded Chest Press', 'Scheibengeladene Brustpresse'),
  ('plate-loaded-chest-supported-row', 'Plate-Loaded Chest-Supported Row', 'Scheibengeladenes brustgestuetztes Rudern'),
  ('plate-loaded-chest-supported-t-bar-row', 'Plate-Loaded Chest-Supported T-Bar Row', 'Scheibengeladenes brustgestuetztes T-Stangen-Rudern'),
  ('plate-loaded-decline-chest-press', 'Plate-Loaded Decline Chest Press', 'Scheibengeladene Negativbank-Brustpresse'),
  ('plate-loaded-dip', 'Plate-Loaded Dip', 'Scheibengeladener Dip'),
  ('plate-loaded-hack-squat', 'Plate-Loaded Hack Squat', 'Scheibengeladene Hack Squats'),
  ('plate-loaded-high-row', 'Plate-Loaded High Row', 'Scheibengeladenes hohes Rudern'),
  ('plate-loaded-hip-thrust', 'Plate-Loaded Hip Thrust', 'Scheibengeladener Hip Thrust'),
  ('plate-loaded-incline-chest-press', 'Plate-Loaded Incline Chest Press', 'Scheibengeladene Schraegbank-Brustpresse'),
  ('plate-loaded-lat-pulldown', 'Plate-Loaded Lat Pulldown', 'Scheibengeladener Latzug'),
  ('plate-loaded-leg-press', 'Plate-Loaded Leg Press', 'Scheibengeladene Beinpresse'),
  ('plate-loaded-low-row', 'Plate-Loaded Low Row', 'Scheibengeladenes tiefes Rudern'),
  ('plate-loaded-pendulum-squat', 'Plate-Loaded Pendulum Squat', 'Scheibengeladene Pendulum-Kniebeuge'),
  ('plate-loaded-preacher-curl', 'Plate-Loaded Preacher Curl', 'Scheibengeladener Preacher-Curl'),
  ('plate-loaded-pullover', 'Plate-Loaded Pullover', 'Scheibengeladener Pullover'),
  ('plate-loaded-seated-calf-raise', 'Plate-Loaded Seated Calf Raise', 'Scheibengeladenes sitzendes Wadenheben'),
  ('plate-loaded-seated-row', 'Plate-Loaded Seated Row', 'Scheibengeladenes sitzendes Rudern'),
  ('plate-loaded-shoulder-press', 'Plate-Loaded Shoulder Press', 'Scheibengeladenes Schulterdruecken'),
  ('plate-loaded-shrug', 'Plate-Loaded Shrug', 'Scheibengeladenes Schulterzucken'),
  ('plate-loaded-single-arm-lat-pulldown', 'Plate-Loaded Single-Arm Lat Pulldown', 'Scheibengeladener einarmiger Latzug'),
  ('plate-loaded-standing-calf-raise', 'Plate-Loaded Standing Calf Raise', 'Scheibengeladenes stehendes Wadenheben'),
  ('plate-loaded-tibia-raise', 'Plate-Loaded Tibia Raise', 'Scheibengeladenes Schienbeinheben'),
  ('plate-loaded-v-squat', 'Plate-Loaded V-Squat', 'Scheibengeladene V-Kniebeuge'),
  ('pull-up', 'Pull-Up', 'Klimmzug'),
  ('push-up', 'Push-Up', 'Liegestuetz'),
  ('reverse-grip-lat-pulldown', 'Reverse-Grip Lat Pulldown', 'Latzug im Untergriff'),
  ('reverse-pec-deck', 'Reverse Pec Deck', 'Reverse Butterfly'),
  ('seated-calf-raise', 'Seated Calf Raise', 'Sitzendes Wadenheben'),
  ('seated-face-pull', 'Seated Face Pull', 'Sitzender Face Pull'),
  ('seated-leg-curl', 'Seated Leg Curl', 'Sitzender Beinbeuger'),
  ('single-arm-cable-curl', 'Single-Arm Cable Curl', 'Einarmiger Kabel Curl'),
  ('single-arm-pulldown', 'Single-Arm Pulldown', 'Einarmiger Latzug'),
  ('single-arm-rope-tricep-extension', 'Single-Arm Rope Tricep Extension', 'Einarmiges Trizepsdruecken mit Seil'),
  ('single-leg-leg-extension', 'Single-Leg Leg Extension', 'Einbeiniger Beinstrecker'),
  ('single-leg-lying-leg-curl', 'Single-Leg Lying Leg Curl', 'Einbeiniger liegender Beinbeuger'),
  ('standing-calf-raise', 'Standing Calf Raise', 'Stehendes Wadenheben'),
  ('sumo-deadlift', 'Barbell Sumo Deadlift', 'Sumo-Langhantel-Kreuzheben'),
  ('trap-bar-deadlift', 'Trap Bar Deadlift', 'Trap-Bar-Kreuzheben')
),
translation_seed(slug, lang_code, name) as (
  select slug, 'en'::public.language_code, name_en from exercise_seed
  union all
  select slug, 'de'::public.language_code, name_de from exercise_seed
)
insert into public.exercise_translations (exercise_id, lang_code, name)
select e.id, ts.lang_code, ts.name
from translation_seed ts
join public.exercises e
  on e.slug = ts.slug
on conflict (exercise_id, lang_code) do update
set name = excluded.name;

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
