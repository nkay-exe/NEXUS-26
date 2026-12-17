-- NEXUS 26 Phase 3: Knowledge Core.
--
-- Sources carry licence metadata; documents have versions; every version has
-- one of the five lifecycle states; chunks belong to one version. Only chunks
-- of approved versions from active, unexpired sources are ever searchable.
-- Embeddings (semantic search) are added in a later migration once the Voyage
-- key exists; search is keyword (full-text) only for now.

create schema if not exists knowledge;
revoke all on schema knowledge from public;
grant usage on schema knowledge to authenticated;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

insert into identity.permissions (key, description) values
  ('knowledge.read_all',       'See knowledge in every state, including unapproved'),
  ('knowledge.manage_sources', 'Register sources and their licences'),
  ('knowledge.submit',         'Upload documents and new versions'),
  ('knowledge.approve',        'Approve reviewed knowledge for use'),
  ('knowledge.search',         'Search approved knowledge');

update identity.permissions set description = 'Review knowledge for accuracy and licence'
where key = 'knowledge.review';

insert into identity.role_permissions (role_key, permission_key) values
  ('learner', 'knowledge.search'),
  ('reviewer', 'knowledge.read_all'), ('reviewer', 'knowledge.approve'),
  ('admin', 'knowledge.read_all'), ('admin', 'knowledge.manage_sources'), ('admin', 'knowledge.submit'),
  ('admin', 'knowledge.review'), ('admin', 'knowledge.approve'),
  ('super_admin', 'knowledge.read_all'), ('super_admin', 'knowledge.manage_sources'),
  ('super_admin', 'knowledge.submit'), ('super_admin', 'knowledge.review'), ('super_admin', 'knowledge.approve');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create type knowledge.licence_type as enum (
  'public_domain', 'cc_by', 'cc_by_sa', 'cc_by_nc', 'cc_by_nc_sa', 'open_other',
  'permission_granted', 'own_content'
);

-- Review effort scales with risk (proposal: small-team review workflow).
create type knowledge.risk_tier as enum ('official', 'open', 'own');

create type knowledge.version_status as enum ('submitted', 'processed', 'reviewed', 'approved', 'retired');

create table knowledge.sources (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (char_length(name) between 2 and 200),
  publisher          text not null check (char_length(publisher) between 2 and 200),
  url                text check (url is null or url ~ '^https?://'),
  risk_tier          knowledge.risk_tier not null,
  licence_type       knowledge.licence_type not null,
  licence_url        text check (licence_url is null or licence_url ~ '^https?://'),
  licence_notes      text not null default '' check (char_length(licence_notes) <= 2000),
  allowed_uses       text[] not null default '{}'
                       check (allowed_uses <@ array['learning_content', 'orion_answers', 'quotation']::text[]),
  licence_expires_on date,
  recheck_on         date not null default (current_date + interval '12 months')::date,
  withdrawn_at       timestamptz,
  created_by         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  -- Third-party content must point to its licence; own content must be marked as such.
  check ((licence_type = 'own_content') = (risk_tier = 'own')),
  check (licence_type = 'own_content' or licence_url is not null)
);

create table knowledge.documents (
  id         uuid primary key default gen_random_uuid(),
  source_id  uuid not null references knowledge.sources (id),
  title      text not null check (char_length(title) between 2 and 300),
  pathway    text not null check (pathway in ('network', 'systems', 'shared')),
  topic      text not null check (char_length(topic) between 2 and 120),
  level      text not null check (level in ('foundation', 'intermediate', 'advanced')),
  language   text not null default 'en' check (language ~ '^[a-z]{2}$'),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table knowledge.document_versions (
  id              uuid primary key default gen_random_uuid(),
  document_id     uuid not null references knowledge.documents (id) on delete cascade,
  version_number  integer not null check (version_number > 0),
  status          knowledge.version_status not null default 'submitted',
  source_format   text not null check (source_format in ('markdown', 'text')),
  source_text     text not null check (octet_length(source_text) between 1 and 2000000),
  content_hash    text not null,
  checks          jsonb not null default '[]'::jsonb,
  submitted_by    uuid references auth.users (id) on delete set null,
  submitted_at    timestamptz not null default now(),
  processed_at    timestamptz,
  reviewed_by     uuid references auth.users (id) on delete set null,
  reviewed_at     timestamptz,
  review_note     text,
  approved_by     uuid references auth.users (id) on delete set null,
  approved_at     timestamptz,
  approval_rule   text,
  retired_at      timestamptz,
  retired_reason  text check (retired_reason in ('rejected', 'superseded', 'licence_expired', 'source_withdrawn')),
  unique (document_id, version_number)
);

create table knowledge.chunks (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references knowledge.document_versions (id) on delete cascade,
  ordinal      integer not null check (ordinal >= 0),
  heading_path text[] not null default '{}',
  heading_text text not null default '',
  content      text not null check (char_length(content) between 1 and 20000),
  word_count   integer not null check (word_count >= 0),
  has_code     boolean not null default false,
  has_table    boolean not null default false,
  fts          tsvector generated always as (
                 setweight(to_tsvector('english'::regconfig, heading_text), 'A') ||
                 setweight(to_tsvector('english'::regconfig, content), 'B')
               ) stored,
  unique (version_id, ordinal)
);

create index chunks_fts_idx on knowledge.chunks using gin (fts);
create index chunks_version_idx on knowledge.chunks (version_id);
create index versions_status_idx on knowledge.document_versions (status);
create unique index one_approved_version_per_document on knowledge.document_versions (document_id)
  where status = 'approved';

create table knowledge.eval_questions (
  id              uuid primary key default gen_random_uuid(),
  question        text not null check (char_length(question) between 5 and 1000),
  -- The passage that should be found: document plus a phrase that must appear in a retrieved chunk.
  expected_document_id uuid not null references knowledge.documents (id) on delete cascade,
  expected_phrase text not null check (char_length(expected_phrase) between 3 and 300),
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now()
);

create table knowledge.eval_runs (
  id          bigint generated always as identity primary key,
  run_at      timestamptz not null default now(),
  run_by      uuid references auth.users (id) on delete set null,
  method      text not null,
  k           integer not null,
  questions   integer not null,
  hits        integer not null,
  details     jsonb not null default '[]'::jsonb
);

-- ---------------------------------------------------------------------------
-- Searchability: one definition used by search and by tests
-- ---------------------------------------------------------------------------

create function knowledge.source_usable(s knowledge.sources) returns boolean
language sql stable set search_path = '' as $$
  select s.withdrawn_at is null
     and (s.licence_expires_on is null or s.licence_expires_on >= current_date)
     and 'orion_answers' = any (s.allowed_uses);
$$;

create view knowledge.searchable_chunks with (security_barrier = true) as
  select c.*, v.document_id, d.title as document_title, d.pathway, d.topic, d.level,
         s.id as source_id, s.name as source_name, s.publisher, s.url as source_url, s.licence_type,
         v.version_number
  from knowledge.chunks c
  join knowledge.document_versions v on v.id = c.version_id and v.status = 'approved'
  join knowledge.documents d on d.id = v.document_id
  join knowledge.sources s on s.id = d.source_id
  where knowledge.source_usable(s);

revoke all on knowledge.searchable_chunks from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Audit triggers
-- ---------------------------------------------------------------------------

create function knowledge.audit_version_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform audit.record('knowledge.submitted', 'document_version', new.id::text,
      jsonb_build_object('document_id', new.document_id, 'version', new.version_number));
  elsif new.status is distinct from old.status then
    perform audit.record('knowledge.' || new.status::text, 'document_version', new.id::text,
      jsonb_build_object('document_id', new.document_id, 'version', new.version_number,
                         'from', old.status, 'rule', new.approval_rule, 'reason', new.retired_reason,
                         'note', coalesce(new.review_note, '')));
  end if;
  return new;
end $$;

create trigger versions_audit after insert or update on knowledge.document_versions
  for each row execute function knowledge.audit_version_change();

create function knowledge.audit_source_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform audit.record(case when tg_op = 'INSERT' then 'knowledge.source_registered' else 'knowledge.source_updated' end,
    'source', new.id::text,
    jsonb_build_object('name', new.name, 'licence', new.licence_type, 'risk', new.risk_tier,
                       'withdrawn', new.withdrawn_at is not null));
  return new;
end $$;

create trigger sources_audit after insert or update on knowledge.sources
  for each row execute function knowledge.audit_source_change();

-- Approved content is immutable: chunks of an approved or retired version cannot change.
create function knowledge.protect_chunks() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_status knowledge.version_status;
begin
  select status into v_status from knowledge.document_versions
  where id = coalesce(new.version_id, old.version_id);
  if v_status in ('reviewed', 'approved', 'retired') then
    raise exception 'chunks of a % version cannot be changed; submit a new version', v_status
      using errcode = '42501';
  end if;
  return coalesce(new, old);
end $$;

create trigger chunks_protect before insert or update or delete on knowledge.chunks
  for each row execute function knowledge.protect_chunks();

-- ---------------------------------------------------------------------------
-- Row-level security (defence in depth; the app uses the functions below)
-- ---------------------------------------------------------------------------

alter table knowledge.sources enable row level security;
alter table knowledge.documents enable row level security;
alter table knowledge.document_versions enable row level security;
alter table knowledge.chunks enable row level security;
alter table knowledge.eval_questions enable row level security;
alter table knowledge.eval_runs enable row level security;

revoke all on all tables in schema knowledge from public, anon, authenticated;
revoke all on all functions in schema knowledge from public, anon, authenticated;
grant select on all tables in schema knowledge to authenticated;
grant execute on function knowledge.source_usable(knowledge.sources) to authenticated;

create policy sources_read on knowledge.sources for select to authenticated
  using ((select identity.has_permission('knowledge.read_all')));
create policy documents_read on knowledge.documents for select to authenticated
  using ((select identity.has_permission('knowledge.read_all')));
create policy eval_questions_read on knowledge.eval_questions for select to authenticated
  using ((select identity.has_permission('knowledge.read_all')));
create policy eval_runs_read on knowledge.eval_runs for select to authenticated
  using ((select identity.has_permission('knowledge.read_all')));
create policy versions_read on knowledge.document_versions for select to authenticated
  using ((select identity.has_permission('knowledge.read_all')));
-- Chunks: staff see all; others only approved, usable content.
create policy chunks_read on knowledge.chunks for select to authenticated
  using (
    (select identity.has_permission('knowledge.read_all'))
    or exists (select 1 from knowledge.searchable_chunks sc where sc.id = chunks.id)
  );

-- ---------------------------------------------------------------------------
-- Public API
-- ---------------------------------------------------------------------------

create function public.knowledge_register_source(
  p_name text, p_publisher text, p_url text, p_risk_tier text, p_licence_type text,
  p_licence_url text, p_licence_notes text, p_allowed_uses text[], p_licence_expires_on date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform identity.require_permission('knowledge.manage_sources');
  insert into knowledge.sources (name, publisher, url, risk_tier, licence_type, licence_url, licence_notes,
                                 allowed_uses, licence_expires_on, created_by)
  values (trim(p_name), trim(p_publisher), nullif(trim(p_url), ''), p_risk_tier::knowledge.risk_tier,
          p_licence_type::knowledge.licence_type, nullif(trim(p_licence_url), ''), coalesce(p_licence_notes, ''),
          coalesce(p_allowed_uses, '{}'), p_licence_expires_on, auth.uid())
  returning id into v_id;
  return v_id;
end $$;

-- Withdrawing a source retires its approved versions immediately.
create function public.knowledge_withdraw_source(p_source uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.require_permission('knowledge.manage_sources');
  update knowledge.sources set withdrawn_at = now() where id = p_source and withdrawn_at is null;
  update knowledge.document_versions v set status = 'retired', retired_at = now(), retired_reason = 'source_withdrawn'
  from knowledge.documents d
  where d.id = v.document_id and d.source_id = p_source and v.status = 'approved';
end $$;

-- Retires approved versions whose source licence has expired. Safe to run on a schedule;
-- search already excludes expired sources at query time.
create function public.knowledge_retire_expired() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  if auth.uid() is not null then
    perform identity.require_permission('knowledge.manage_sources');
  end if;
  update knowledge.document_versions v set status = 'retired', retired_at = now(), retired_reason = 'licence_expired'
  from knowledge.documents d join knowledge.sources s on s.id = d.source_id
  where d.id = v.document_id and v.status = 'approved'
    and s.licence_expires_on is not null and s.licence_expires_on < current_date;
  get diagnostics n = row_count;
  return n;
end $$;

-- Creates a document (when p_document is null) or a new version of one. Uploads
-- are refused unless the source is registered, active and licensed.
create function public.knowledge_submit(
  p_document uuid, p_source uuid, p_title text, p_pathway text, p_topic text, p_level text,
  p_format text, p_text text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_doc uuid := p_document;
  v_source knowledge.sources;
  v_version uuid;
  v_next integer;
begin
  perform identity.require_permission('knowledge.submit');
  if v_doc is null then
    select * into v_source from knowledge.sources where id = p_source;
    if not found then raise exception 'unknown source' using errcode = '22023'; end if;
    if v_source.withdrawn_at is not null then raise exception 'source is withdrawn' using errcode = '22023'; end if;
    if v_source.licence_expires_on is not null and v_source.licence_expires_on < current_date then
      raise exception 'source licence has expired' using errcode = '22023';
    end if;
    insert into knowledge.documents (source_id, title, pathway, topic, level, created_by)
    values (p_source, trim(p_title), p_pathway, trim(p_topic), p_level, auth.uid())
    returning id into v_doc;
  else
    select s.* into v_source from knowledge.sources s join knowledge.documents d on d.source_id = s.id
    where d.id = v_doc;
    if not found then raise exception 'unknown document' using errcode = '22023'; end if;
    if v_source.withdrawn_at is not null then raise exception 'source is withdrawn' using errcode = '22023'; end if;
  end if;

  select coalesce(max(version_number), 0) + 1 into v_next from knowledge.document_versions where document_id = v_doc;
  insert into knowledge.document_versions (document_id, version_number, source_format, source_text, content_hash, submitted_by)
  values (v_doc, v_next, p_format, p_text, encode(sha256(convert_to(p_text, 'UTF8')), 'hex'), auth.uid())
  returning id into v_version;
  return v_version;
end $$;

-- Stores the chunks and automatic check results produced by the app's parser.
create function public.knowledge_store_processing(p_version uuid, p_chunks jsonb, p_checks jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_status knowledge.version_status;
begin
  perform identity.require_permission('knowledge.submit');
  select status into v_status from knowledge.document_versions where id = p_version for update;
  if v_status is distinct from 'submitted' then
    raise exception 'version is not awaiting processing' using errcode = '22023';
  end if;
  if jsonb_typeof(p_chunks) <> 'array' or jsonb_array_length(p_chunks) = 0 then
    raise exception 'no chunks' using errcode = '22023';
  end if;
  insert into knowledge.chunks (version_id, ordinal, heading_path, heading_text, content, word_count, has_code, has_table)
  select p_version, (c ->> 'ordinal')::int,
         coalesce(array(select jsonb_array_elements_text(c -> 'headingPath')), '{}'),
         coalesce((select string_agg(h, ' ') from jsonb_array_elements_text(c -> 'headingPath') h), ''),
         c ->> 'content', (c ->> 'wordCount')::int,
         coalesce((c ->> 'hasCode')::boolean, false), coalesce((c ->> 'hasTable')::boolean, false)
  from jsonb_array_elements(p_chunks) c;
  update knowledge.document_versions
  set status = 'processed', processed_at = now(), checks = coalesce(p_checks, '[]'::jsonb)
  where id = p_version;
end $$;

-- Reviewer decision on a processed version: pass (-> reviewed) or reject (-> retired).
create function public.knowledge_review(p_version uuid, p_decision text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_status knowledge.version_status;
begin
  perform identity.require_permission('knowledge.review');
  if p_decision not in ('pass', 'reject') then raise exception 'unknown decision' using errcode = '22023'; end if;
  if char_length(coalesce(trim(p_note), '')) < 3 then
    raise exception 'a review note is required' using errcode = '22023';
  end if;
  select status into v_status from knowledge.document_versions where id = p_version for update;
  if v_status is distinct from 'processed' then
    raise exception 'only processed versions can be reviewed' using errcode = '22023';
  end if;
  if p_decision = 'pass' then
    update knowledge.document_versions
    set status = 'reviewed', reviewed_by = auth.uid(), reviewed_at = now(), review_note = trim(p_note)
    where id = p_version;
  else
    update knowledge.document_versions
    set status = 'retired', retired_at = now(), retired_reason = 'rejected',
        reviewed_by = auth.uid(), reviewed_at = now(), review_note = trim(p_note)
    where id = p_version;
  end if;
end $$;

-- Approval rule per risk tier (proposal, small-team review workflow):
--   official, open: one human who reviewed or approves.
--   own content: a second person, or the same person after a 48-hour cooling-off re-read.
create function knowledge.approval_rule(p_version uuid, p_approver uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v knowledge.document_versions;
  v_tier knowledge.risk_tier;
begin
  select * into v from knowledge.document_versions where id = p_version;
  select s.risk_tier into v_tier from knowledge.documents d join knowledge.sources s on s.id = d.source_id
  where d.id = v.document_id;
  if v_tier in ('official', 'open') then
    return 'single_human';
  end if;
  if p_approver is distinct from v.submitted_by or p_approver is distinct from v.reviewed_by then
    return 'own:second_person';
  end if;
  if v.reviewed_at <= now() - interval '48 hours' then
    return 'own:cooling_off_reread';
  end if;
  return null;  -- not yet allowed
end $$;

create function public.knowledge_approve(p_version uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v knowledge.document_versions;
  v_rule text;
begin
  perform identity.require_permission('knowledge.approve');
  select * into v from knowledge.document_versions where id = p_version for update;
  if v.status is distinct from 'reviewed' then
    raise exception 'only reviewed versions can be approved' using errcode = '22023';
  end if;
  v_rule := knowledge.approval_rule(p_version, auth.uid());
  if v_rule is null then
    raise exception 'own content needs a second person, or a re-read at least 48 hours after your review'
      using errcode = '42501';
  end if;
  -- Retire the previously approved version of this document.
  update knowledge.document_versions
  set status = 'retired', retired_at = now(), retired_reason = 'superseded'
  where document_id = v.document_id and status = 'approved';
  update knowledge.document_versions
  set status = 'approved', approved_by = auth.uid(), approved_at = now(), approval_rule = v_rule,
      review_note = case when coalesce(trim(p_note), '') = '' then review_note
                         else coalesce(review_note || E'\n', '') || 'Approval: ' || trim(p_note) end
  where id = p_version;
end $$;

-- Keyword search over approved, usable content only. Returns citations with every hit.
create function public.knowledge_search(p_query text, p_limit integer default 8, p_pathway text default null)
returns table (
  chunk_id uuid, rank real, heading_path text[], content text, document_id uuid, document_title text,
  version_number integer, source_name text, publisher text, source_url text, licence_type text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  q tsquery;
begin
  perform identity.require_permission('knowledge.search');
  if char_length(coalesce(trim(p_query), '')) < 2 then return; end if;
  -- Match any term (OR) and rank by how many terms match and how close together they are,
  -- so natural questions work; a plain AND query misses most of them.
  q := nullif(replace(plainto_tsquery('english', left(p_query, 500))::text, ' & ', ' | '), '')::tsquery;
  if q is null then return; end if;
  return query
    select sc.id, ts_rank_cd(sc.fts, q, 32)::real, sc.heading_path, sc.content, sc.document_id,
           sc.document_title, sc.version_number, sc.source_name, sc.publisher, sc.source_url,
           sc.licence_type::text
    from knowledge.searchable_chunks sc
    where sc.fts @@ q and (p_pathway is null or sc.pathway in (p_pathway, 'shared'))
    order by 2 desc, sc.id
    limit least(greatest(p_limit, 1), 30);
end $$;

-- Read model for admin screens.
create function public.knowledge_list_sources() returns setof jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('knowledge.read_all');
  return query
    select to_jsonb(s) || jsonb_build_object(
             'usable', knowledge.source_usable(s),
             'documents', (select count(*) from knowledge.documents d where d.source_id = s.id))
    from knowledge.sources s order by s.created_at desc;
end $$;

create function public.knowledge_list_versions(p_status text default null) returns setof jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('knowledge.read_all');
  return query
    select jsonb_build_object(
      'id', v.id, 'document_id', d.id, 'title', d.title, 'version_number', v.version_number,
      'status', v.status, 'pathway', d.pathway, 'topic', d.topic, 'level', d.level,
      'source_name', s.name, 'risk_tier', s.risk_tier, 'submitted_at', v.submitted_at,
      'reviewed_at', v.reviewed_at, 'approved_at', v.approved_at, 'retired_reason', v.retired_reason,
      'chunk_count', (select count(*) from knowledge.chunks c where c.version_id = v.id),
      'warnings', (select count(*) from jsonb_array_elements(v.checks) x where x ->> 'level' in ('warning', 'error')))
    from knowledge.document_versions v
    join knowledge.documents d on d.id = v.document_id
    join knowledge.sources s on s.id = d.source_id
    where p_status is null or v.status::text = p_status
    order by v.submitted_at desc
    limit 200;
end $$;

create function public.knowledge_get_version(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  result jsonb;
begin
  perform identity.require_permission('knowledge.read_all');
  select jsonb_build_object(
    'version', to_jsonb(v) - 'source_text',
    'document', to_jsonb(d),
    'source', to_jsonb(s) || jsonb_build_object('usable', knowledge.source_usable(s)),
    'chunks', coalesce((select jsonb_agg(to_jsonb(c) - 'fts' order by c.ordinal) from knowledge.chunks c
                        where c.version_id = v.id), '[]'::jsonb),
    'approval_rule_if_approved_now', knowledge.approval_rule(v.id, auth.uid()),
    'previous_approved', (select jsonb_build_object('id', pv.id, 'version_number', pv.version_number)
                          from knowledge.document_versions pv
                          where pv.document_id = v.document_id and pv.status = 'approved' and pv.id <> v.id)
  ) into result
  from knowledge.document_versions v
  join knowledge.documents d on d.id = v.document_id
  join knowledge.sources s on s.id = d.source_id
  where v.id = p_version;
  return result;
end $$;

create function public.knowledge_add_eval_question(p_question text, p_document uuid, p_phrase text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform identity.require_permission('knowledge.review');
  insert into knowledge.eval_questions (question, expected_document_id, expected_phrase, created_by)
  values (trim(p_question), p_document, trim(p_phrase), auth.uid())
  returning id into v_id;
  perform audit.record('knowledge.eval_question_added', 'eval_question', v_id::text, '{}'::jsonb);
  return v_id;
end $$;

-- Runs every evaluation question through search and records the hit rate at k.
-- A hit: one of the top k results comes from the expected document and contains the expected phrase.
create function public.knowledge_run_eval(p_k integer default 8) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q record;
  v_hit boolean;
  v_rank integer;
  v_details jsonb := '[]'::jsonb;
  v_total integer := 0;
  v_hits integer := 0;
  v_run bigint;
begin
  perform identity.require_permission('knowledge.review');
  for q in select * from knowledge.eval_questions order by created_at loop
    select r.n into v_rank from (
      select row_number() over () as n, s.document_id, s.content
      from public.knowledge_search(q.question, p_k) s
    ) r
    where r.document_id = q.expected_document_id and position(lower(q.expected_phrase) in lower(r.content)) > 0
    order by r.n limit 1;
    v_hit := v_rank is not null;
    v_total := v_total + 1;
    if v_hit then v_hits := v_hits + 1; end if;
    v_details := v_details || jsonb_build_object('question_id', q.id, 'question', q.question, 'hit', v_hit, 'rank', v_rank);
  end loop;
  insert into knowledge.eval_runs (run_by, method, k, questions, hits, details)
  values (auth.uid(), 'keyword_fts', p_k, v_total, v_hits, v_details)
  returning id into v_run;
  perform audit.record('knowledge.eval_run', 'eval_run', v_run::text,
                       jsonb_build_object('k', p_k, 'questions', v_total, 'hits', v_hits));
  return jsonb_build_object('run_id', v_run, 'k', p_k, 'questions', v_total, 'hits', v_hits, 'details', v_details);
end $$;

create function public.knowledge_list_eval() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('knowledge.read_all');
  return jsonb_build_object(
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'question', e.question,
                  'expected_phrase', e.expected_phrase, 'document_title', d.title) order by e.created_at)
                  from knowledge.eval_questions e join knowledge.documents d on d.id = e.expected_document_id), '[]'::jsonb),
    'runs', coalesce((select jsonb_agg(to_jsonb(r) - 'details' order by r.id desc)
                      from (select * from knowledge.eval_runs order by id desc limit 10) r), '[]'::jsonb),
    'last_run', (select to_jsonb(r) from knowledge.eval_runs r order by id desc limit 1)
  );
end $$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'knowledge_register_source(text,text,text,text,text,text,text,text[],date)',
    'knowledge_withdraw_source(uuid)', 'knowledge_retire_expired()',
    'knowledge_submit(uuid,uuid,text,text,text,text,text,text)',
    'knowledge_store_processing(uuid,jsonb,jsonb)', 'knowledge_review(uuid,text,text)',
    'knowledge_approve(uuid,text)', 'knowledge_search(text,integer,text)',
    'knowledge_list_sources()', 'knowledge_list_versions(text)', 'knowledge_get_version(uuid)',
    'knowledge_add_eval_question(text,uuid,text)', 'knowledge_run_eval(integer)', 'knowledge_list_eval()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
