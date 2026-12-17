-- NEXUS 26 Phase 4: courses, lessons, quizzes, progress and lab results.
--
-- Lesson text is never stored here. Each lesson points to a Knowledge Core
-- document, and learners only see a lesson while that document has an approved
-- version from a usable source that allows 'learning_content'. Quizzes need
-- their own approval, and correct answers never leave the database before the
-- learner submits.

create schema if not exists learning;
revoke all on schema learning from public;
grant usage on schema learning to authenticated;

insert into identity.permissions (key, description) values
  ('courses.manage', 'Create and update courses, lessons and quizzes'),
  ('courses.learn',  'Take courses, quizzes and labs');

insert into identity.role_permissions (role_key, permission_key) values
  ('learner', 'courses.learn'),
  ('admin', 'courses.manage'), ('admin', 'courses.learn'),
  ('super_admin', 'courses.manage'), ('super_admin', 'courses.learn');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table learning.courses (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title      text not null check (char_length(title) between 2 and 200),
  summary    text not null default '' check (char_length(summary) <= 2000),
  pathway    text not null check (pathway in ('network', 'systems', 'shared')),
  level      text not null check (level in ('foundation', 'intermediate', 'advanced')),
  position   integer not null default 0,
  updated_at timestamptz not null default now()
);

create table learning.course_modules (
  id        uuid primary key default gen_random_uuid(),
  course_id uuid not null references learning.courses (id) on delete cascade,
  slug      text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title     text not null check (char_length(title) between 2 and 200),
  position  integer not null,
  unique (course_id, slug)
);

create table learning.lessons (
  id          uuid primary key default gen_random_uuid(),
  module_id   uuid not null references learning.course_modules (id) on delete cascade,
  slug        text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title       text not null check (char_length(title) between 2 and 200),
  position    integer not null,
  minutes     integer not null default 10 check (minutes between 1 and 240),
  lab         text check (lab in ('subnetting')),
  document_id uuid not null unique references knowledge.documents (id),
  unique (module_id, slug)
);

create table learning.quiz_questions (
  id            uuid primary key default gen_random_uuid(),
  lesson_id     uuid not null references learning.lessons (id) on delete cascade,
  key           text not null check (key ~ '^[a-z0-9-]{1,60}$'),
  position      integer not null,
  prompt        text not null check (char_length(prompt) between 5 and 1000),
  choices       jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 6),
  correct_index integer not null,
  explanation   text not null check (char_length(explanation) between 5 and 2000),
  active        boolean not null default true,
  check (correct_index >= 0 and correct_index < jsonb_array_length(choices)),
  unique (lesson_id, key)
);

-- A quiz is approved as a whole; any change to its questions clears the approval.
create table learning.quiz_approvals (
  lesson_id   uuid primary key references learning.lessons (id) on delete cascade,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz not null default now()
);

create table learning.quiz_attempts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  lesson_id  uuid not null references learning.lessons (id) on delete cascade,
  answers    jsonb not null,
  score      integer not null,
  total      integer not null,
  created_at timestamptz not null default now()
);
create index on learning.quiz_attempts (user_id, lesson_id);

create table learning.lesson_progress (
  user_id      uuid not null references auth.users (id) on delete cascade,
  lesson_id    uuid not null references learning.lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table learning.lab_results (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  lab        text not null check (lab in ('subnetting')),
  kind       text not null check (char_length(kind) between 1 and 40),
  seed       integer not null,
  correct    boolean not null,
  created_at timestamptz not null default now()
);
create index on learning.lab_results (user_id, lab);

alter table learning.courses enable row level security;
alter table learning.course_modules enable row level security;
alter table learning.lessons enable row level security;
alter table learning.quiz_questions enable row level security;
alter table learning.quiz_approvals enable row level security;
alter table learning.quiz_attempts enable row level security;
alter table learning.lesson_progress enable row level security;
alter table learning.lab_results enable row level security;

-- Learners read their own records; everything else goes through functions.
grant select on learning.quiz_attempts, learning.lesson_progress, learning.lab_results to authenticated;
create policy own_attempts on learning.quiz_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy own_progress on learning.lesson_progress for select to authenticated using (user_id = (select auth.uid()));
create policy own_lab_results on learning.lab_results for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- The approved version a lesson shows, if its source still allows learning use.
create function learning.live_version(p_document uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select v.id
  from knowledge.document_versions v
  join knowledge.documents d on d.id = v.document_id
  join knowledge.sources s on s.id = d.source_id
  where v.document_id = p_document and v.status = 'approved'
    and s.withdrawn_at is null
    and (s.licence_expires_on is null or s.licence_expires_on >= current_date)
    and 'learning_content' = any (s.allowed_uses)
  limit 1;
$$;
revoke execute on function learning.live_version(uuid) from public;

create function learning.quiz_live(p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from learning.quiz_approvals where lesson_id = p_lesson)
     and exists (select 1 from learning.quiz_questions where lesson_id = p_lesson and active);
$$;
revoke execute on function learning.quiz_live(uuid) from public;

create function learning.clear_quiz_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from learning.quiz_approvals where lesson_id = coalesce(new.lesson_id, old.lesson_id);
  return null;
end $$;

create trigger quiz_questions_changed
  after insert or update or delete on learning.quiz_questions
  for each row execute function learning.clear_quiz_approval();

-- ---------------------------------------------------------------------------
-- Public API: learners
-- ---------------------------------------------------------------------------

create function public.learning_list_courses() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('courses.learn');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'slug', c.slug, 'title', c.title, 'summary', c.summary, 'pathway', c.pathway, 'level', c.level,
      'lessons', (select count(*) from learning.lessons l join learning.course_modules m on m.id = l.module_id
                  where m.course_id = c.id and learning.live_version(l.document_id) is not null),
      'completed', (select count(*) from learning.lesson_progress p join learning.lessons l on l.id = p.lesson_id
                    join learning.course_modules m on m.id = l.module_id
                    where m.course_id = c.id and p.user_id = auth.uid()
                      and learning.live_version(l.document_id) is not null)
    ) order by c.position, c.title)
    from learning.courses c
  ), '[]'::jsonb);
end $$;

create function public.learning_get_course(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_course learning.courses;
begin
  perform identity.require_permission('courses.learn');
  select * into v_course from learning.courses where slug = p_slug;
  if not found then return null; end if;
  return jsonb_build_object(
    'slug', v_course.slug, 'title', v_course.title, 'summary', v_course.summary,
    'pathway', v_course.pathway, 'level', v_course.level,
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug, 'title', m.title,
        'lessons', coalesce((
          select jsonb_agg(jsonb_build_object(
            'slug', l.slug, 'title', l.title, 'minutes', l.minutes, 'lab', l.lab,
            'has_quiz', learning.quiz_live(l.id),
            'completed', exists (select 1 from learning.lesson_progress p where p.lesson_id = l.id and p.user_id = auth.uid())
          ) order by l.position)
          from learning.lessons l
          where l.module_id = m.id and learning.live_version(l.document_id) is not null
        ), '[]'::jsonb)
      ) order by m.position)
      from learning.course_modules m where m.course_id = v_course.id
    ), '[]'::jsonb)
  );
end $$;

-- Lesson text and quiz questions, without the correct answers.
create function public.learning_get_lesson(p_course text, p_lesson text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_lesson learning.lessons;
  v_version uuid;
  v_text text;
  v_ordered jsonb;
  v_index integer;
begin
  perform identity.require_permission('courses.learn');
  select l.* into v_lesson
  from learning.lessons l
  join learning.course_modules m on m.id = l.module_id
  join learning.courses c on c.id = m.course_id
  where c.slug = p_course and l.slug = p_lesson;
  if not found then return null; end if;
  v_version := learning.live_version(v_lesson.document_id);
  if v_version is null then return null; end if;
  select source_text into v_text from knowledge.document_versions where id = v_version;

  -- Previous and next live lessons across the whole course, for navigation.
  select jsonb_agg(jsonb_build_object('slug', l.slug, 'title', l.title) order by m.position, l.position)
  into v_ordered
  from learning.lessons l
  join learning.course_modules m on m.id = l.module_id
  join learning.courses c on c.id = m.course_id
  where c.slug = p_course and learning.live_version(l.document_id) is not null;
  select (i - 1)::integer into v_index
  from jsonb_array_elements(v_ordered) with ordinality as e(item, i)
  where item ->> 'slug' = p_lesson;

  return jsonb_build_object(
    'id', v_lesson.id, 'slug', v_lesson.slug, 'title', v_lesson.title, 'minutes', v_lesson.minutes,
    'lab', v_lesson.lab, 'text', v_text,
    'completed', exists (select 1 from learning.lesson_progress p where p.lesson_id = v_lesson.id and p.user_id = auth.uid()),
    'previous', case when v_index > 0 then v_ordered -> (v_index - 1) end,
    'next', v_ordered -> (v_index + 1),
    'quiz', case when learning.quiz_live(v_lesson.id) then coalesce((
      select jsonb_agg(jsonb_build_object('key', q.key, 'prompt', q.prompt, 'choices', q.choices) order by q.position)
      from learning.quiz_questions q where q.lesson_id = v_lesson.id and q.active
    ), '[]'::jsonb) end,
    'best_score', (select jsonb_build_object('score', a.score, 'total', a.total)
                   from learning.quiz_attempts a where a.lesson_id = v_lesson.id and a.user_id = auth.uid()
                   order by a.score::numeric / a.total desc, a.created_at desc limit 1)
  );
end $$;

-- Scores a quiz. Passing (80% or more) completes the lesson.
create function public.learning_submit_quiz(p_lesson uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_document uuid;
  v_results jsonb;
  v_score integer;
  v_total integer;
  v_passed boolean;
begin
  perform identity.require_permission('courses.learn');
  select document_id into v_document from learning.lessons where id = p_lesson;
  if not found or learning.live_version(v_document) is null or not learning.quiz_live(p_lesson) then
    raise exception 'quiz not available' using errcode = '22023';
  end if;
  if jsonb_typeof(p_answers) <> 'object' then
    raise exception 'answers must be an object' using errcode = '22023';
  end if;
  if (select count(*) from learning.quiz_attempts
      where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'too many attempts, wait a minute' using errcode = '22023';
  end if;

  select jsonb_agg(jsonb_build_object(
           'key', q.key,
           'given', case when jsonb_typeof(p_answers -> q.key) = 'number' then (p_answers ->> q.key)::integer end,
           'correct_index', q.correct_index,
           'correct', (p_answers ->> q.key) = q.correct_index::text,
           'explanation', q.explanation) order by q.position),
         count(*) filter (where (p_answers ->> q.key) = q.correct_index::text),
         count(*)
  into v_results, v_score, v_total
  from learning.quiz_questions q where q.lesson_id = p_lesson and q.active;

  insert into learning.quiz_attempts (user_id, lesson_id, answers, score, total)
  values (auth.uid(), p_lesson, p_answers, v_score, v_total);

  v_passed := v_score * 100 >= v_total * 80;
  if v_passed then
    insert into learning.lesson_progress (user_id, lesson_id) values (auth.uid(), p_lesson)
    on conflict do nothing;
  end if;
  return jsonb_build_object('score', v_score, 'total', v_total, 'passed', v_passed, 'results', v_results);
end $$;

-- Lessons without a quiz are completed by hand.
create function public.learning_complete_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_document uuid;
begin
  perform identity.require_permission('courses.learn');
  select document_id into v_document from learning.lessons where id = p_lesson;
  if not found or learning.live_version(v_document) is null then
    raise exception 'lesson not available' using errcode = '22023';
  end if;
  if learning.quiz_live(p_lesson) then
    raise exception 'pass the quiz to complete this lesson' using errcode = '22023';
  end if;
  insert into learning.lesson_progress (user_id, lesson_id) values (auth.uid(), p_lesson) on conflict do nothing;
end $$;

create function public.learning_record_lab(p_lab text, p_kind text, p_seed integer, p_correct boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.require_permission('courses.learn');
  if (select count(*) from learning.lab_results
      where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 60 then
    raise exception 'too many answers, slow down' using errcode = '22023';
  end if;
  insert into learning.lab_results (user_id, lab, kind, seed, correct) values (auth.uid(), p_lab, p_kind, p_seed, p_correct);
end $$;

create function public.learning_lab_stats(p_lab text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'attempts', attempts, 'correct', correct) order by kind), '[]'::jsonb)
  from (select kind, count(*) as attempts, count(*) filter (where correct) as correct
        from learning.lab_results where user_id = auth.uid() and lab = p_lab group by kind) s;
$$;

-- ---------------------------------------------------------------------------
-- Public API: staff
-- ---------------------------------------------------------------------------

-- Creates or updates a course from its manifest. Lessons must already point to
-- knowledge documents (the app submits lesson text through the Knowledge Core
-- first). Lessons, modules and questions missing from the manifest are removed
-- or deactivated; changed questions clear the quiz approval (trigger).
create function public.learning_upsert_course(p_course jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_course uuid;
  v_module uuid;
  v_lesson uuid;
  m jsonb;
  l jsonb;
  q jsonb;
  mi integer := 0;
  li integer;
  qi integer;
  v_module_slugs text[] := '{}';
  v_lesson_slugs text[];
  v_question_keys text[];
begin
  perform identity.require_permission('courses.manage');
  insert into learning.courses (slug, title, summary, pathway, level, position, updated_at)
  values (p_course ->> 'slug', p_course ->> 'title', coalesce(p_course ->> 'summary', ''),
          p_course ->> 'pathway', p_course ->> 'level', coalesce((p_course ->> 'position')::integer, 0), now())
  on conflict (slug) do update set title = excluded.title, summary = excluded.summary, pathway = excluded.pathway,
    level = excluded.level, position = excluded.position, updated_at = now()
  returning id into v_course;

  for m in select * from jsonb_array_elements(p_course -> 'modules') loop
    mi := mi + 1;
    v_module_slugs := v_module_slugs || (m ->> 'slug');
    insert into learning.course_modules (course_id, slug, title, position)
    values (v_course, m ->> 'slug', m ->> 'title', mi)
    on conflict (course_id, slug) do update set title = excluded.title, position = excluded.position
    returning id into v_module;

    li := 0;
    v_lesson_slugs := '{}';
    for l in select * from jsonb_array_elements(m -> 'lessons') loop
      li := li + 1;
      v_lesson_slugs := v_lesson_slugs || (l ->> 'slug');
      insert into learning.lessons (module_id, slug, title, position, minutes, lab, document_id)
      values (v_module, l ->> 'slug', l ->> 'title', li, coalesce((l ->> 'minutes')::integer, 10),
              nullif(l ->> 'lab', ''), (l ->> 'document_id')::uuid)
      on conflict (module_id, slug) do update set title = excluded.title, position = excluded.position,
        minutes = excluded.minutes, lab = excluded.lab, document_id = excluded.document_id
      returning id into v_lesson;

      qi := 0;
      v_question_keys := '{}';
      for q in select * from jsonb_array_elements(coalesce(l -> 'quiz', '[]'::jsonb)) loop
        qi := qi + 1;
        v_question_keys := v_question_keys || (q ->> 'key');
        insert into learning.quiz_questions (lesson_id, key, position, prompt, choices, correct_index, explanation, active)
        values (v_lesson, q ->> 'key', qi, q ->> 'prompt', q -> 'choices', (q ->> 'correct_index')::integer,
                q ->> 'explanation', true)
        on conflict (lesson_id, key) do update set position = excluded.position, prompt = excluded.prompt,
          choices = excluded.choices, correct_index = excluded.correct_index, explanation = excluded.explanation,
          active = true
        where (learning.quiz_questions.position, learning.quiz_questions.prompt, learning.quiz_questions.choices,
               learning.quiz_questions.correct_index, learning.quiz_questions.explanation, learning.quiz_questions.active)
          is distinct from (excluded.position, excluded.prompt, excluded.choices, excluded.correct_index,
                            excluded.explanation, true);
      end loop;
      update learning.quiz_questions set active = false
      where lesson_id = v_lesson and active and not (key = any (v_question_keys));
    end loop;
    delete from learning.lessons where module_id = v_module and not (slug = any (v_lesson_slugs));
  end loop;
  delete from learning.course_modules where course_id = v_course and not (slug = any (v_module_slugs));

  perform audit.record('course.upserted', 'course', v_course::text, jsonb_build_object('slug', p_course ->> 'slug'));
  return v_course;
end $$;

-- What staff need to manage a course: every lesson, its document state and its quiz state.
create function public.learning_admin_course(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (identity.has_permission('courses.manage') or identity.has_permission('knowledge.read_all')) then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'slug', c.slug, 'title', c.title,
      'lessons', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', l.id, 'module', m.title, 'slug', l.slug, 'title', l.title, 'document_id', l.document_id,
          'live', learning.live_version(l.document_id) is not null,
          'latest_version', (select jsonb_build_object('id', v.id, 'status', v.status, 'content_hash', v.content_hash,
                                                       'version_number', v.version_number)
                             from knowledge.document_versions v where v.document_id = l.document_id
                             order by v.version_number desc limit 1),
          'questions', (select count(*) from learning.quiz_questions q where q.lesson_id = l.id and q.active),
          'quiz_approved', exists (select 1 from learning.quiz_approvals a where a.lesson_id = l.id)
        ) order by m.position, l.position)
        from learning.course_modules m join learning.lessons l on l.module_id = m.id
        where m.course_id = c.id
      ), '[]'::jsonb))
    from learning.courses c where c.slug = p_slug
  );
end $$;

-- Full quiz with answers, for the reviewer.
create function public.learning_admin_quiz(p_lesson uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('knowledge.approve');
  return coalesce((
    select jsonb_agg(jsonb_build_object('key', q.key, 'prompt', q.prompt, 'choices', q.choices,
                                        'correct_index', q.correct_index, 'explanation', q.explanation)
                     order by q.position)
    from learning.quiz_questions q where q.lesson_id = p_lesson and q.active), '[]'::jsonb);
end $$;

create function public.learning_approve_quiz(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.require_permission('knowledge.approve');
  if not exists (select 1 from learning.quiz_questions where lesson_id = p_lesson and active) then
    raise exception 'quiz has no questions' using errcode = '22023';
  end if;
  insert into learning.quiz_approvals (lesson_id, approved_by) values (p_lesson, auth.uid())
  on conflict (lesson_id) do update set approved_by = excluded.approved_by, approved_at = now();
  perform audit.record('quiz.approved', 'lesson', p_lesson::text, '{}'::jsonb);
end $$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'learning_list_courses()', 'learning_get_course(text)', 'learning_get_lesson(text, text)',
    'learning_submit_quiz(uuid, jsonb)', 'learning_complete_lesson(uuid)',
    'learning_record_lab(text, text, integer, boolean)', 'learning_lab_stats(text)',
    'learning_upsert_course(jsonb)', 'learning_admin_course(text)', 'learning_admin_quiz(uuid)',
    'learning_approve_quiz(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
