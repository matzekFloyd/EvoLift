-- Skipped session exercises should not keep leftover sets or cardio.
-- History and stats already treat Skip as "did not do this exercise".

delete from public.workout_sets
where session_exercise_id in (
  select id
  from public.workout_session_exercises
  where not_done = true
);

delete from public.workout_cardio_entries
where session_exercise_id in (
  select id
  from public.workout_session_exercises
  where not_done = true
);

create function public.clear_logs_when_session_exercise_skipped()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.not_done then
    delete from public.workout_sets
    where session_exercise_id = new.id;
    delete from public.workout_cardio_entries
    where session_exercise_id = new.id;
  end if;
  return new;
end;
$$;

create trigger trg_workout_session_exercises_clear_skipped_logs
after insert or update of not_done
on public.workout_session_exercises
for each row
when (new.not_done)
execute function public.clear_logs_when_session_exercise_skipped();

create function public.drop_log_when_session_exercise_skipped()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.workout_session_exercises
    where id = new.session_exercise_id
      and not_done = true
  ) then
    return null;
  end if;
  return new;
end;
$$;

create trigger trg_workout_sets_drop_when_skipped
before insert or update on public.workout_sets
for each row
execute function public.drop_log_when_session_exercise_skipped();

create trigger trg_workout_cardio_entries_drop_when_skipped
before insert or update on public.workout_cardio_entries
for each row
execute function public.drop_log_when_session_exercise_skipped();
