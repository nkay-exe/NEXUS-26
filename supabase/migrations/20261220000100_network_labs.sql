-- NEXUS 26 labs stage 1: progress for the interactive network labs (topology builder).
--
-- Each learner has one row per lab holding their saved work (the network they built and the pings
-- they ran) and which tasks and questions they have passed. The server action re-runs the
-- simulator and the checks before calling learning_save_sim_lab; like learning_record_lab, the
-- function trusts the results it is given, so this records progress, not a certification.

create table learning.sim_lab_progress (
  user_id           uuid not null references auth.users (id) on delete cascade,
  lab               text not null check (lab in ('first-network', 'mac-learning', 'default-gateway')),
  work              jsonb not null check (jsonb_typeof(work) = 'object' and pg_column_size(work) <= 65536),
  tasks_passed      text[] not null default '{}' check (cardinality(tasks_passed) <= 20),
  questions_correct text[] not null default '{}' check (cardinality(questions_correct) <= 20),
  total             integer not null check (total between 1 and 40),
  completed_at      timestamptz,
  updated_at        timestamptz not null default now(),
  primary key (user_id, lab)
);

alter table learning.sim_lab_progress enable row level security;
grant select on learning.sim_lab_progress to authenticated;
create policy own_sim_lab_progress on learning.sim_lab_progress for select to authenticated
  using (user_id = (select auth.uid()));

-- Lessons may now point at the new labs too.
alter table learning.lessons drop constraint lessons_lab_check;
alter table learning.lessons add constraint lessons_lab_check
  check (lab in ('subnetting', 'first-network', 'mac-learning', 'default-gateway'));

create function public.learning_save_sim_lab(
  p_lab text, p_work jsonb, p_tasks text[], p_questions text[], p_total integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_done boolean;
  v_row learning.sim_lab_progress;
begin
  perform identity.require_permission('courses.learn');
  if exists (select 1 from learning.sim_lab_progress
             where user_id = auth.uid() and lab = p_lab and updated_at > now() - interval '1 second') then
    raise exception 'too many saves, slow down' using errcode = '22023';
  end if;
  v_done := cardinality(coalesce(p_tasks, '{}')) + cardinality(coalesce(p_questions, '{}')) >= p_total;
  insert into learning.sim_lab_progress as s (user_id, lab, work, tasks_passed, questions_correct, total, completed_at)
  values (auth.uid(), p_lab, p_work, coalesce(p_tasks, '{}'), coalesce(p_questions, '{}'), p_total,
          case when v_done then now() end)
  on conflict (user_id, lab) do update set
    work = excluded.work,
    tasks_passed = excluded.tasks_passed,
    questions_correct = excluded.questions_correct,
    total = excluded.total,
    -- The first completion is kept, even if the learner later changes the network.
    completed_at = coalesce(s.completed_at, excluded.completed_at),
    updated_at = now()
  returning * into v_row;
  return jsonb_build_object('completed_at', v_row.completed_at);
end $$;

create function public.learning_get_sim_lab(p_lab text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('courses.learn');
  return (select jsonb_build_object(
            'work', work, 'tasks_passed', to_jsonb(tasks_passed), 'questions_correct', to_jsonb(questions_correct),
            'total', total, 'completed_at', completed_at, 'updated_at', updated_at)
          from learning.sim_lab_progress where user_id = auth.uid() and lab = p_lab);
end $$;

create function public.learning_sim_lab_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('courses.learn');
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'lab', lab, 'passed', cardinality(tasks_passed) + cardinality(questions_correct),
            'total', total, 'completed_at', completed_at) order by lab), '[]'::jsonb)
          from learning.sim_lab_progress where user_id = auth.uid());
end $$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'learning_save_sim_lab(text, jsonb, text[], text[], integer)', 'learning_get_sim_lab(text)', 'learning_sim_lab_summary()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
