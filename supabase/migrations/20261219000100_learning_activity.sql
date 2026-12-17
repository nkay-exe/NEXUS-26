-- NEXUS 26: read-only learning activity for the learner's own dashboard.
--
-- One function, no new tables or permissions. It reads only the caller's own
-- rows (auth.uid()) from lesson_progress, quiz_attempts and lab_results, and
-- lists only lessons that are live (approved), like learning_get_course.
-- Days are calendar days in UTC.

create function public.learning_my_activity(p_days integer default 84) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 84), 7), 371);
  v_from date := (now() at time zone 'utc')::date - (v_days - 1);
begin
  perform identity.require_permission('courses.learn');
  return jsonb_build_object(
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'lessons', (select count(*) from learning.lesson_progress p
                    where p.user_id = auth.uid() and (p.completed_at at time zone 'utc')::date = d.day),
        'quizzes', (select count(*) from learning.quiz_attempts a
                    where a.user_id = auth.uid() and (a.created_at at time zone 'utc')::date = d.day),
        'lab', (select count(*) from learning.lab_results r
                where r.user_id = auth.uid() and (r.created_at at time zone 'utc')::date = d.day)
      ) order by d.day), '[]'::jsonb)
      from (select generate_series(v_from, (now() at time zone 'utc')::date, interval '1 day')::date as day) d
    ),
    'recent', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'course', x.course_slug, 'course_title', x.course_title, 'module', x.module_title,
        'lesson', x.lesson_slug, 'title', x.lesson_title, 'minutes', x.minutes,
        'completed_at', x.completed_at
      ) order by x.completed_at desc), '[]'::jsonb)
      from (
        select c.slug as course_slug, c.title as course_title, m.title as module_title,
               l.slug as lesson_slug, l.title as lesson_title, l.minutes, p.completed_at
        from learning.lesson_progress p
        join learning.lessons l on l.id = p.lesson_id
        join learning.course_modules m on m.id = l.module_id
        join learning.courses c on c.id = m.course_id
        where p.user_id = auth.uid() and learning.live_version(l.document_id) is not null
        order by p.completed_at desc
        limit 6
      ) x
    )
  );
end $$;

revoke all on function public.learning_my_activity(integer) from public, anon;
grant execute on function public.learning_my_activity(integer) to authenticated;
