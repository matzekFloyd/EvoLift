-- Templates, plan days, and sessions can store an optional cardio target duration.
-- Strength stats stay on weight and reps. Cardio rows keep duration only.

alter table public.workout_template_exercises
  add column if not exists target_duration_seconds integer;

alter table public.workout_plan_day_exercises
  add column if not exists target_duration_seconds integer;

alter table public.workout_session_exercises
  add column if not exists target_duration_seconds integer;

alter table public.workout_template_exercises
  drop constraint if exists workout_template_exercises_target_duration_chk;
alter table public.workout_template_exercises
  add constraint workout_template_exercises_target_duration_chk
  check (
    target_duration_seconds is null
    or (target_duration_seconds > 0 and target_duration_seconds <= 86400)
  );

alter table public.workout_plan_day_exercises
  drop constraint if exists workout_plan_day_exercises_target_duration_chk;
alter table public.workout_plan_day_exercises
  add constraint workout_plan_day_exercises_target_duration_chk
  check (
    target_duration_seconds is null
    or (target_duration_seconds > 0 and target_duration_seconds <= 86400)
  );

alter table public.workout_session_exercises
  drop constraint if exists workout_session_exercises_target_duration_chk;
alter table public.workout_session_exercises
  add constraint workout_session_exercises_target_duration_chk
  check (
    target_duration_seconds is null
    or (target_duration_seconds > 0 and target_duration_seconds <= 86400)
  );

comment on column public.workout_template_exercises.target_duration_seconds is
  'Optional cardio target duration in seconds. Strength exercises leave this empty.';
comment on column public.workout_plan_day_exercises.target_duration_seconds is
  'Optional cardio target duration in seconds. Strength exercises leave this empty.';
comment on column public.workout_session_exercises.target_duration_seconds is
  'Optional cardio target duration copied from a template or plan. Strength exercises leave this empty.';

create or replace function public.enforce_planned_exercise_kind()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  kind public.exercise_kind;
begin
  select e.kind into kind
  from public.exercises e
  where e.id = new.exercise_id;

  if kind = 'cardio' then
    new.base_weight_kg := null;
    new.target_sets := null;
    new.target_reps := null;
    new.target_weight_kg := null;
    if tg_table_name = 'workout_plan_day_exercises' then
      new.target_reps_max := null;
    end if;
  else
    new.target_duration_seconds := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_workout_template_exercises_kind on public.workout_template_exercises;
create trigger trg_workout_template_exercises_kind
before insert or update on public.workout_template_exercises
for each row execute function public.enforce_planned_exercise_kind();

drop trigger if exists trg_workout_plan_day_exercises_kind on public.workout_plan_day_exercises;
create trigger trg_workout_plan_day_exercises_kind
before insert or update on public.workout_plan_day_exercises
for each row execute function public.enforce_planned_exercise_kind();

drop trigger if exists trg_workout_session_exercises_kind on public.workout_session_exercises;
create trigger trg_workout_session_exercises_kind
before insert or update on public.workout_session_exercises
for each row execute function public.enforce_planned_exercise_kind();

grant execute on function public.enforce_planned_exercise_kind() to authenticated;
grant execute on function public.enforce_planned_exercise_kind() to service_role;

create or replace function public.save_workout_plan(
  p_plan_id uuid,
  p_name text,
  p_notes text,
  p_is_active boolean,
  p_days jsonb,
  p_user_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path to 'public'
as $$
declare
  v_user_id uuid;
  v_plan_id uuid;
  v_name text;
  v_notes text;
  v_day jsonb;
  v_exercise jsonb;
  v_day_id uuid;
  v_position integer := 0;
  v_exercise_position integer;
  v_kept_ids uuid[] := array[]::uuid[];
  v_existing_id uuid;
begin
  if auth.uid() is not null then
    v_user_id := auth.uid();
  elsif current_user in ('service_role', 'postgres') then
    v_user_id := p_user_id;
  else
    v_user_id := null;
  end if;

  if v_user_id is null then
    raise exception 'You must be logged in.';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if length(v_name) = 0 then
    raise exception 'Please enter a plan name.';
  end if;
  if length(v_name) > 120 then
    raise exception 'Plan name cannot be longer than 120 characters.';
  end if;

  v_notes := nullif(trim(coalesce(p_notes, '')), '');
  if v_notes is not null and length(v_notes) > 500 then
    raise exception 'Plan notes cannot be longer than 500 characters.';
  end if;

  if p_days is null or jsonb_typeof(p_days) <> 'array' then
    raise exception 'Please provide the plan days.';
  end if;

  if p_plan_id is null then
    insert into public.workout_plans (user_id, name, notes, is_active)
    values (v_user_id, v_name, v_notes, coalesce(p_is_active, false))
    returning id into v_plan_id;
  else
    update public.workout_plans
    set
      name = v_name,
      notes = v_notes,
      is_active = coalesce(p_is_active, false)
    where id = p_plan_id and user_id = v_user_id
    returning id into v_plan_id;

    if v_plan_id is null then
      raise exception 'Plan not found.';
    end if;
  end if;

  for v_day in select value from jsonb_array_elements(p_days)
  loop
    if length(trim(coalesce(v_day->>'name', ''))) = 0 then
      raise exception 'Please enter a name for each day.';
    end if;
    if length(trim(v_day->>'name')) > 80 then
      raise exception 'Day name cannot be longer than 80 characters.';
    end if;

    if coalesce(v_day->>'id', '') <> '' then
      v_existing_id := (v_day->>'id')::uuid;
      if v_existing_id = any (v_kept_ids) then
        raise exception 'Each day can only appear once.';
      end if;
      if not exists (
        select 1
        from public.workout_plan_days d
        where d.id = v_existing_id and d.plan_id = v_plan_id
      ) then
        raise exception 'That day is not part of this plan.';
      end if;
      v_kept_ids := array_append(v_kept_ids, v_existing_id);
    end if;
  end loop;

  update public.workout_plan_days
  set position = position + 100000
  where plan_id = v_plan_id;

  delete from public.workout_plan_days
  where plan_id = v_plan_id
    and not (id = any (v_kept_ids));

  for v_day in select value from jsonb_array_elements(p_days)
  loop
    v_position := v_position + 1;

    if coalesce(v_day->>'id', '') <> '' then
      v_day_id := (v_day->>'id')::uuid;
      update public.workout_plan_days
      set
        name = trim(v_day->>'name'),
        position = v_position
      where id = v_day_id and plan_id = v_plan_id;

      delete from public.workout_plan_day_exercises
      where plan_day_id = v_day_id;
    else
      insert into public.workout_plan_days (plan_id, name, position)
      values (v_plan_id, trim(v_day->>'name'), v_position)
      returning id into v_day_id;
    end if;

    v_exercise_position := 0;
    for v_exercise in
      select value
      from jsonb_array_elements(coalesce(v_day->'exercises', '[]'::jsonb))
    loop
      if coalesce(v_exercise->>'exercise_id', '') = '' then
        raise exception 'Please choose an exercise for each row.';
      end if;

      v_exercise_position := v_exercise_position + 1;
      insert into public.workout_plan_day_exercises (
        plan_day_id,
        exercise_id,
        position,
        target_sets,
        target_reps,
        target_reps_max,
        target_weight_kg,
        base_weight_kg,
        notes,
        target_duration_seconds
      )
      values (
        v_day_id,
        (v_exercise->>'exercise_id')::uuid,
        v_exercise_position,
        (v_exercise->>'target_sets')::integer,
        (v_exercise->>'target_reps')::integer,
        coalesce(
          (v_exercise->>'target_reps_max')::integer,
          (v_exercise->>'target_reps')::integer
        ),
        (v_exercise->>'target_weight_kg')::numeric,
        (v_exercise->>'base_weight_kg')::numeric,
        nullif(trim(coalesce(v_exercise->>'notes', '')), ''),
        (v_exercise->>'target_duration_seconds')::integer
      );
    end loop;
  end loop;

  return v_plan_id;
exception
  when unique_violation then
    if sqlerrm ilike '%workout_plans_user_lower_name_uniq%' then
      raise exception 'A plan with this name already exists.';
    end if;
    if sqlerrm ilike '%workout_plans_one_active_per_user%' then
      raise exception 'Another plan is already active. Try again.';
    end if;
    raise;
end;
$$;


alter function public.save_workout_plan(uuid, text, text, boolean, jsonb, uuid) owner to postgres;

revoke all on function public.save_workout_plan(uuid, text, text, boolean, jsonb, uuid) from public;
grant execute on function public.save_workout_plan(uuid, text, text, boolean, jsonb, uuid) to authenticated;
grant execute on function public.save_workout_plan(uuid, text, text, boolean, jsonb, uuid) to service_role;

create or replace function public.workout_plan_snapshot(p_plan_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  select jsonb_build_object(
    'name', p.name,
    'notes', p.notes,
    'days', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', d.id,
          'name', d.name,
          'position', d.position,
          'exercises', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'exercise_id', e.exercise_id,
                'position', e.position,
                'target_sets', e.target_sets,
                'target_reps', e.target_reps,
                'target_reps_max', e.target_reps_max,
                'target_weight_kg', e.target_weight_kg,
                'base_weight_kg', e.base_weight_kg,
                'notes', e.notes,
                'target_duration_seconds', e.target_duration_seconds
              )
              order by e.position
            )
            from public.workout_plan_day_exercises e
            where e.plan_day_id = d.id
          ), '[]'::jsonb)
        )
        order by d.position
      )
      from public.workout_plan_days d
      where d.plan_id = p.id
    ), '[]'::jsonb)
  )
  from public.workout_plans p
  where p.id = p_plan_id;
$$;


create or replace function public.instantiate_workout_template(
  p_template_id uuid,
  p_performed_on date,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_session_id uuid;
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1
    from public.workout_templates wt
    where wt.id = p_template_id and wt.user_id = v_user_id
  ) then
    raise exception 'Template not found';
  end if;

  if p_performed_on is null then
    raise exception 'Performed date required';
  end if;

  insert into public.workout_sessions (
    user_id,
    performed_on,
    notes,
    source_template_id
  )
  values (
    v_user_id,
    p_performed_on,
    nullif(trim(p_notes), ''),
    p_template_id
  )
  returning id into v_session_id;

  insert into public.workout_session_exercises (
    session_id,
    exercise_id,
    position,
    target_sets,
    target_reps,
    target_weight_kg,
    base_weight_kg,
    notes,
    target_duration_seconds
  )
  select
    v_session_id,
    wte.exercise_id,
    wte.position,
    wte.target_sets,
    wte.target_reps,
    wte.target_weight_kg,
    wte.base_weight_kg,
    wte.notes,
    wte.target_duration_seconds
  from public.workout_template_exercises as wte
  where wte.template_id = p_template_id
  order by wte.position;

  return v_session_id;
end;
$$;

alter function public.instantiate_workout_template(uuid, date, text) owner to postgres;
revoke all on function public.instantiate_workout_template(uuid, date, text) from public;
grant execute on function public.instantiate_workout_template(uuid, date, text) to authenticated;
grant execute on function public.instantiate_workout_template(uuid, date, text) to service_role;

create or replace function public.import_account_transfer(
  p_user_id uuid,
  p_payload jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path to public
as $$
declare
  v_user_id uuid;
  v_mode text;
  v_profile jsonb;
  v_item jsonb;
  v_day jsonb;
  v_exercise jsonb;
  v_set jsonb;
  v_template_id uuid;
  v_plan_id uuid;
  v_day_id uuid;
  v_session_id uuid;
  v_session_exercise_id uuid;
  v_template_ids jsonb := '{}'::jsonb;
  v_plan_ids jsonb := '{}'::jsonb;
  v_day_ids jsonb := '{}'::jsonb;
  v_position integer;
  v_exercise_position integer;
  v_bodyweight_inserted boolean := false;
  v_ref text;
begin
  if auth.uid() is not null then
    v_user_id := auth.uid();
  elsif current_user in ('service_role', 'postgres') then
    v_user_id := p_user_id;
  else
    raise exception 'You must be logged in.';
  end if;

  if v_user_id is null or jsonb_typeof(p_payload) is distinct from 'object' then
    raise exception 'This file is not an EvoLift account export.';
  end if;

  v_mode := p_payload->>'mode';
  if v_mode not in ('add', 'replace') then
    raise exception 'Choose add or replace.';
  end if;

  if v_mode = 'replace' then
    delete from public.workout_sessions where user_id = v_user_id;
    delete from public.workout_templates where user_id = v_user_id;
    delete from public.workout_plans where user_id = v_user_id;
    delete from public.strength_milestones where user_id = v_user_id;
    delete from public.user_bodyweight_log where user_id = v_user_id;
    delete from public.user_exercise_defaults where user_id = v_user_id;
    delete from public.user_hidden_exercises where user_id = v_user_id;
  end if;

  v_profile := coalesce(p_payload->'profile', '{}'::jsonb);
  if coalesce((v_profile->>'write')::boolean, false) then
    insert into public.user_profile_metrics (
      user_id,
      bodyweight_kg,
      height_cm,
      sex,
      date_of_birth,
      birth_year
    )
    values (
      v_user_id,
      (v_profile->>'bodyweight_kg')::numeric,
      (v_profile->>'height_cm')::numeric,
      (v_profile->>'sex')::public.profile_sex,
      (v_profile->>'date_of_birth')::date,
      case
        when v_profile->>'date_of_birth' is null then null
        else extract(year from (v_profile->>'date_of_birth')::date)::integer
      end
    )
    on conflict (user_id) do update
    set
      bodyweight_kg = excluded.bodyweight_kg,
      height_cm = excluded.height_cm,
      sex = excluded.sex,
      date_of_birth = excluded.date_of_birth,
      birth_year = excluded.birth_year;
  end if;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'bodyweight', '[]'::jsonb))
  loop
    insert into public.user_bodyweight_log (user_id, logged_on, bodyweight_kg)
    values (
      v_user_id,
      (v_item->>'logged_on')::date,
      (v_item->>'bodyweight_kg')::numeric
    );
    v_bodyweight_inserted := true;
  end loop;

  if (v_mode = 'replace' or v_bodyweight_inserted)
     and exists (
       select 1 from public.user_bodyweight_log where user_id = v_user_id
     ) then
    insert into public.user_profile_metrics (user_id, bodyweight_kg)
    values (
      v_user_id,
      (
        select bodyweight_kg
        from public.user_bodyweight_log
        where user_id = v_user_id
        order by logged_on desc
        limit 1
      )
    )
    on conflict (user_id) do update
    set bodyweight_kg = excluded.bodyweight_kg;
  end if;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'hidden_exercise_ids', '[]'::jsonb))
  loop
    insert into public.user_hidden_exercises (user_id, exercise_id)
    values (v_user_id, (v_item #>> '{}')::uuid);
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'defaults', '[]'::jsonb))
  loop
    insert into public.user_exercise_defaults (
      user_id,
      exercise_id,
      default_base_weight_kg,
      default_target_sets,
      default_target_reps,
      default_target_weight_kg,
      suggest_warmups,
      suggest_target,
      max_suggested_warmup_sets
    )
    values (
      v_user_id,
      (v_item->>'exercise_id')::uuid,
      (v_item->>'default_base_weight_kg')::numeric,
      (v_item->>'default_target_sets')::integer,
      (v_item->>'default_target_reps')::integer,
      (v_item->>'default_target_weight_kg')::numeric,
      coalesce((v_item->>'suggest_warmups')::boolean, true),
      coalesce((v_item->>'suggest_target')::boolean, true),
      (v_item->>'max_suggested_warmup_sets')::integer
    );
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'templates', '[]'::jsonb))
  loop
    insert into public.workout_templates (user_id, name, notes)
    values (v_user_id, v_item->>'name', nullif(v_item->>'notes', ''))
    returning id into v_template_id;
    v_template_ids := v_template_ids || jsonb_build_object(v_item->>'ref', v_template_id);
    v_position := 0;
    for v_exercise in
      select value from jsonb_array_elements(coalesce(v_item->'exercises', '[]'::jsonb))
    loop
      v_position := v_position + 1;
      insert into public.workout_template_exercises (
        template_id,
        exercise_id,
        position,
        target_sets,
        target_reps,
        target_weight_kg,
        base_weight_kg,
        notes,
        target_duration_seconds
      )
      values (
        v_template_id,
        (v_exercise->>'exercise_id')::uuid,
        v_position,
        (v_exercise->>'target_sets')::integer,
        (v_exercise->>'target_reps')::integer,
        (v_exercise->>'target_weight_kg')::numeric,
        (v_exercise->>'base_weight_kg')::numeric,
        nullif(v_exercise->>'notes', ''),
        (v_exercise->>'target_duration_seconds')::integer
      );
    end loop;
    if v_position = 0 then
      raise exception 'A template has no exercises.';
    end if;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'plans', '[]'::jsonb))
  loop
    insert into public.workout_plans (user_id, name, notes, is_active)
    values (
      v_user_id,
      v_item->>'name',
      nullif(v_item->>'notes', ''),
      coalesce((v_item->>'active')::boolean, false)
    )
    returning id into v_plan_id;
    v_plan_ids := v_plan_ids || jsonb_build_object(v_item->>'ref', v_plan_id);
    v_position := 0;
    for v_day in
      select value from jsonb_array_elements(coalesce(v_item->'days', '[]'::jsonb))
    loop
      v_position := v_position + 1;
      insert into public.workout_plan_days (plan_id, name, position)
      values (v_plan_id, v_day->>'name', v_position)
      returning id into v_day_id;
      v_day_ids := v_day_ids || jsonb_build_object(v_day->>'ref', v_day_id);
      v_exercise_position := 0;
      for v_exercise in
        select value from jsonb_array_elements(coalesce(v_day->'exercises', '[]'::jsonb))
      loop
        v_exercise_position := v_exercise_position + 1;
        insert into public.workout_plan_day_exercises (
          plan_day_id,
          exercise_id,
          position,
          target_sets,
          target_reps,
          target_reps_max,
          target_weight_kg,
          base_weight_kg,
          notes,
          target_duration_seconds
        )
        values (
          v_day_id,
          (v_exercise->>'exercise_id')::uuid,
          v_exercise_position,
          (v_exercise->>'target_sets')::integer,
          (v_exercise->>'target_reps')::integer,
          coalesce(
            (v_exercise->>'target_reps_max')::integer,
            (v_exercise->>'target_reps')::integer
          ),
          (v_exercise->>'target_weight_kg')::numeric,
          (v_exercise->>'base_weight_kg')::numeric,
          nullif(v_exercise->>'notes', ''),
          (v_exercise->>'target_duration_seconds')::integer
        );
      end loop;
      if v_exercise_position = 0 then
        raise exception 'A plan day has no exercises.';
      end if;
    end loop;
    if v_position = 0 then
      raise exception 'A plan has no days.';
    end if;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'sessions', '[]'::jsonb))
  loop
    v_template_id := null;
    v_plan_id := null;
    v_day_id := null;
    v_ref := nullif(v_item->>'template_ref', '');
    if v_ref is not null then
      v_template_id := (v_template_ids->>v_ref)::uuid;
      if v_template_id is null then
        raise exception 'The file refers to a template that is not in the file.';
      end if;
    end if;
    v_ref := nullif(v_item->>'plan_ref', '');
    if v_ref is not null then
      v_plan_id := (v_plan_ids->>v_ref)::uuid;
      if v_plan_id is null then
        raise exception 'The file refers to a plan that is not in the file.';
      end if;
    end if;
    v_ref := nullif(v_item->>'plan_day_ref', '');
    if v_ref is not null then
      v_day_id := (v_day_ids->>v_ref)::uuid;
      if v_day_id is null then
        raise exception 'The file refers to a plan day that is not in the file.';
      end if;
    end if;

    insert into public.workout_sessions (
      user_id,
      performed_on,
      notes,
      source_template_id,
      plan_id,
      plan_day_id,
      started_at,
      completed_at
    )
    values (
      v_user_id,
      (v_item->>'performed_on')::date,
      nullif(v_item->>'notes', ''),
      v_template_id,
      v_plan_id,
      v_day_id,
      (v_item->>'started_at')::timestamptz,
      (v_item->>'completed_at')::timestamptz
    )
    returning id into v_session_id;

    v_position := 0;
    for v_exercise in
      select value from jsonb_array_elements(coalesce(v_item->'exercises', '[]'::jsonb))
    loop
      v_position := v_position + 1;
      insert into public.workout_session_exercises (
        session_id,
        exercise_id,
        position,
        base_weight_kg,
        target_sets,
        target_reps,
        target_weight_kg,
        notes,
        not_done,
        target_duration_seconds
      )
      values (
        v_session_id,
        (v_exercise->>'exercise_id')::uuid,
        v_position,
        (v_exercise->>'base_weight_kg')::numeric,
        (v_exercise->>'target_sets')::integer,
        (v_exercise->>'target_reps')::integer,
        (v_exercise->>'target_weight_kg')::numeric,
        nullif(v_exercise->>'notes', ''),
        coalesce((v_exercise->>'not_done')::boolean, false),
        (v_exercise->>'target_duration_seconds')::integer
      )
      returning id into v_session_exercise_id;

      for v_set in
        select value from jsonb_array_elements(coalesce(v_exercise->'sets', '[]'::jsonb))
      loop
        insert into public.workout_sets (
          session_exercise_id,
          set_number,
          reps,
          weight_kg,
          is_warmup,
          performed_at,
          notes
        )
        values (
          v_session_exercise_id,
          (v_set->>'set_number')::integer,
          (v_set->>'reps')::integer,
          (v_set->>'weight_kg')::numeric,
          coalesce((v_set->>'is_warmup')::boolean, false),
          (v_set->>'performed_at')::timestamptz,
          nullif(v_set->>'notes', '')
        );
      end loop;
    end loop;
    if v_position = 0 then
      raise exception 'A session has no exercises.';
    end if;
  end loop;

  for v_item in
    select value from jsonb_array_elements(coalesce(p_payload->'goals', '[]'::jsonb))
  loop
    insert into public.strength_milestones (
      user_id,
      exercise_id,
      milestone_type,
      target_weight_kg,
      bodyweight_multiple,
      min_reps,
      due_on,
      note,
      achieved_at,
      achieved_bodyweight_kg,
      achieved_threshold_kg
    )
    values (
      v_user_id,
      (v_item->>'exercise_id')::uuid,
      (v_item->>'milestone_type')::public.strength_milestone_type,
      (v_item->>'target_weight_kg')::numeric,
      (v_item->>'bodyweight_multiple')::numeric,
      coalesce((v_item->>'min_reps')::integer, 1),
      (v_item->>'due_on')::date,
      nullif(v_item->>'note', ''),
      (v_item->>'achieved_at')::timestamptz,
      (v_item->>'achieved_bodyweight_kg')::numeric,
      (v_item->>'achieved_threshold_kg')::numeric
    );
  end loop;

  return jsonb_build_object('ok', true);
exception
  when unique_violation then
    if sqlerrm ilike '%workout_templates_user_lower_name_uniq%' then
      raise exception 'A template with this name is already in this account.';
    elsif sqlerrm ilike '%workout_plans_user_lower_name_uniq%' then
      raise exception 'A plan with this name is already in this account.';
    elsif sqlerrm ilike '%user_bodyweight_log_user_date_key%' then
      raise exception 'That date already has a bodyweight.';
    else
      raise exception 'This file conflicts with data already in this account.';
    end if;
  when check_violation then
    if sqlerrm ilike '%open workout session limit%' then
      raise exception 'You already have 3 open workout sessions. Finish one from Home before starting another.';
    end if;
    raise;
end;
$$;


alter function public.import_account_transfer(uuid, jsonb) owner to postgres;

revoke all on function public.import_account_transfer(uuid, jsonb) from public;
grant execute on function public.import_account_transfer(uuid, jsonb) to authenticated;
grant execute on function public.import_account_transfer(uuid, jsonb) to service_role;

comment on function public.import_account_transfer(uuid, jsonb) is
  'Adds or replaces the signed-in user''s workout data from a validated export. Password, API tokens, and the exercise catalog are left unchanged.';
