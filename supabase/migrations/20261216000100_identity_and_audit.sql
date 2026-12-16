-- NEXUS 26 Phase 2: identity, roles, consent and audit log.
--
-- Design (see docs/adr/0003-database-access.md):
--   * Tables live in module schemas (identity, audit) that are NOT exposed
--     through the Supabase Data API. The app talks to the database only through
--     the small set of functions in `public` defined at the end of this file.
--   * Row-level security is enabled on every table anyway (defence in depth),
--     so even a direct connection as `authenticated` cannot read other users'
--     rows.
--   * Staff roles (reviewer, admin, super_admin) only count when the session has
--     completed multi-factor authentication (JWT claim aal = 'aal2'). Without
--     MFA a staff member has learner rights only.
--   * audit.audit_events is append-only for everyone, including the table owner.


create schema if not exists identity;
create schema if not exists audit;

revoke all on schema identity from public;
revoke all on schema audit from public;
grant usage on schema identity to authenticated;
grant usage on schema audit to authenticated;

-- ---------------------------------------------------------------------------
-- Roles and permissions as data
-- ---------------------------------------------------------------------------

create table identity.roles (
  key         text primary key check (key ~ '^[a-z_]{2,32}$'),
  description text not null,
  is_staff    boolean not null default false,
  rank        integer not null unique
);

create table identity.permissions (
  key         text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table identity.role_permissions (
  role_key       text not null references identity.roles (key) on delete cascade,
  permission_key text not null references identity.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

insert into identity.roles (key, description, is_staff, rank) values
  ('learner',     'Studies, uses ORION and the Sandbox, manages own data', false, 10),
  ('reviewer',    'Reviews knowledge for accuracy and licence (from Phase 3)', true, 20),
  ('admin',       'Manages users, learner/reviewer roles and reads the audit log', true, 30),
  ('super_admin', 'Everything an admin can do, plus granting admin roles', true, 40);

insert into identity.permissions (key, description) values
  ('profile.read_own',       'Read own profile'),
  ('profile.update_own',     'Update own display name'),
  ('consent.manage_own',     'Record and read own consents'),
  ('knowledge.review',       'Review knowledge documents (used from Phase 3; no resource uses it yet)'),
  ('admin.access',           'Open the admin area'),
  ('users.read',             'List users, their roles and consents'),
  ('roles.grant_basic',      'Grant or revoke the learner and reviewer roles'),
  ('roles.grant_privileged', 'Grant or revoke the admin and super_admin roles'),
  ('audit.read',             'Read the audit log');

insert into identity.role_permissions (role_key, permission_key)
select r, p from (values
  ('learner', 'profile.read_own'), ('learner', 'profile.update_own'), ('learner', 'consent.manage_own'),
  ('reviewer', 'knowledge.review'),
  ('admin', 'admin.access'), ('admin', 'users.read'), ('admin', 'roles.grant_basic'), ('admin', 'audit.read'),
  ('super_admin', 'admin.access'), ('super_admin', 'users.read'), ('super_admin', 'roles.grant_basic'),
  ('super_admin', 'roles.grant_privileged'), ('super_admin', 'audit.read')
) as t (r, p);

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------

-- Personal data lives here only; other modules reference users by id, so a
-- deletion request (Act 843 s33) is handled by deleting the auth user.
create table identity.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table identity.user_roles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  role_key   text not null references identity.roles (key),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role_key)
);

create table identity.consents (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  notice_key     text not null check (notice_key ~ '^[a-z_]{2,40}$'),
  notice_version text not null check (notice_version ~ '^[0-9A-Za-z.\-]{1,20}$'),
  consented_at   timestamptz not null default now(),
  unique (user_id, notice_key, notice_version)
);

-- ---------------------------------------------------------------------------
-- Audit log (append-only)
-- ---------------------------------------------------------------------------

create table audit.audit_events (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id    uuid,              -- null = system / SQL console
  action      text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target_type text,
  target_id   text,
  ip          inet,
  details     jsonb not null default '{}'::jsonb
);
-- actor_id is deliberately not a foreign key: the log must survive user deletion.

create index audit_events_occurred_at_idx on audit.audit_events (occurred_at desc);
create index audit_events_actor_idx on audit.audit_events (actor_id);

create function audit.prevent_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'audit.audit_events is append-only (% blocked)', tg_op
    using errcode = 'insufficient_privilege';
end $$;

create trigger audit_events_no_update before update or delete on audit.audit_events
  for each row execute function audit.prevent_change();
create trigger audit_events_no_truncate before truncate on audit.audit_events
  for each statement execute function audit.prevent_change();

-- Best-effort client IP from the Data API request headers (null elsewhere).
create function audit.request_ip() returns inet
language plpgsql stable set search_path = '' as $$
declare
  raw text;
begin
  raw := split_part(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''), ',', 1);
  return nullif(trim(raw), '')::inet;
exception when others then
  return null;
end $$;

create function audit.record(
  p_action text, p_target_type text default null, p_target_id text default null,
  p_details jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into audit.audit_events (actor_id, action, target_type, target_id, ip, details)
  values (auth.uid(), p_action, p_target_type, p_target_id, audit.request_ip(), coalesce(p_details, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------------
-- Access helpers (used by RLS policies and the public API functions)
-- ---------------------------------------------------------------------------

create function identity.current_aal() returns text
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1');
$$;

-- Effective permissions of the current session. Staff roles count only at aal2.
create function identity.current_permissions() returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct rp.permission_key
  from identity.user_roles ur
  join identity.roles r on r.key = ur.role_key
  join identity.role_permissions rp on rp.role_key = ur.role_key
  where ur.user_id = auth.uid()
    and (not r.is_staff or identity.current_aal() = 'aal2');
$$;

create function identity.has_permission(p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from identity.current_permissions() as cp(k) where cp.k = p_permission);
$$;

create function identity.require_permission(p_permission text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not identity.has_permission(p_permission) then
    raise exception 'permission denied: %', p_permission using errcode = '42501';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function identity.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on identity.profiles
  for each row execute function identity.touch_updated_at();

-- Every role change, from any path (API, SQL console, migration), is audited.
create function identity.audit_role_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform audit.record('role.granted', 'user', new.user_id::text, jsonb_build_object('role', new.role_key));
    return new;
  else
    perform audit.record('role.revoked', 'user', old.user_id::text, jsonb_build_object('role', old.role_key));
    return old;
  end if;
end $$;

create trigger user_roles_audit after insert or delete on identity.user_roles
  for each row execute function identity.audit_role_change();

-- New auth user: create profile, give the learner role, record consent given at sign-up.
create function identity.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name    text;
  v_version text;
begin
  v_name := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
                          split_part(coalesce(new.email, 'learner'), '@', 1)), 80);
  perform audit.record('auth.sign_up', 'user', new.id::text, '{}'::jsonb);
  insert into identity.profiles (id, display_name) values (new.id, v_name);
  insert into identity.user_roles (user_id, role_key) values (new.id, 'learner');

  v_version := new.raw_user_meta_data ->> 'privacy_notice_version';
  if v_version is not null and v_version ~ '^[0-9A-Za-z.\-]{1,20}$' then
    insert into identity.consents (user_id, notice_key, notice_version)
    values (new.id, 'privacy_notice', v_version);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function identity.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table identity.roles            enable row level security;
alter table identity.permissions      enable row level security;
alter table identity.role_permissions enable row level security;
alter table identity.profiles         enable row level security;
alter table identity.user_roles       enable row level security;
alter table identity.consents         enable row level security;
alter table audit.audit_events        enable row level security;

revoke all on all tables in schema identity from public, anon, authenticated;
revoke all on all tables in schema audit from public, anon, authenticated;
revoke all on all functions in schema identity from public, anon, authenticated;
revoke all on all functions in schema audit from public, anon, authenticated;

grant select on identity.roles, identity.permissions, identity.role_permissions to authenticated;
grant select on identity.profiles, identity.user_roles, identity.consents to authenticated;
grant update (display_name) on identity.profiles to authenticated;
grant insert (user_id, notice_key, notice_version) on identity.consents to authenticated;
grant select on audit.audit_events to authenticated;
grant execute on function identity.has_permission(text) to authenticated;
grant execute on function identity.current_aal() to authenticated;

create policy roles_read on identity.roles for select to authenticated using (true);
create policy permissions_read on identity.permissions for select to authenticated using (true);
create policy role_permissions_read on identity.role_permissions for select to authenticated using (true);

create policy profiles_read on identity.profiles for select to authenticated
  using (id = (select auth.uid()) or (select identity.has_permission('users.read')));
create policy profiles_update_own on identity.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy user_roles_read on identity.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select identity.has_permission('users.read')));
-- No insert/update/delete grants: roles change only through public.grant_role / revoke_role.

create policy consents_read on identity.consents for select to authenticated
  using (user_id = (select auth.uid()) or (select identity.has_permission('users.read')));
create policy consents_insert_own on identity.consents for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy audit_read on audit.audit_events for select to authenticated
  using ((select identity.has_permission('audit.read')));

-- ---------------------------------------------------------------------------
-- Public API (the only functions the app calls)
-- ---------------------------------------------------------------------------

create function public.my_access() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return null;
  end if;
  return jsonb_build_object(
    'user_id', v_uid,
    'display_name', (select display_name from identity.profiles where id = v_uid),
    'aal', identity.current_aal(),
    'roles', coalesce((select jsonb_agg(role_key order by r.rank)
                        from identity.user_roles ur join identity.roles r on r.key = ur.role_key
                        where ur.user_id = v_uid), '[]'::jsonb),
    'permissions', coalesce((select jsonb_agg(k order by k) from identity.current_permissions() as cp(k)), '[]'::jsonb),
    'mfa_required', exists (select 1 from identity.user_roles ur join identity.roles r on r.key = ur.role_key
                            where ur.user_id = v_uid and r.is_staff)
  );
end $$;

create function public.update_my_profile(p_display_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.require_permission('profile.update_own');
  update identity.profiles set display_name = trim(p_display_name) where id = auth.uid();
end $$;

create function public.record_consent(p_notice_key text, p_notice_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.require_permission('consent.manage_own');
  insert into identity.consents (user_id, notice_key, notice_version)
  values (auth.uid(), p_notice_key, p_notice_version)
  on conflict do nothing;
  perform audit.record('consent.recorded', 'user', auth.uid()::text,
                       jsonb_build_object('notice', p_notice_key, 'version', p_notice_version));
end $$;

-- Auth events the app reports after Supabase Auth calls succeed.
create function public.log_auth_event(p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if p_action not in ('auth.sign_in', 'auth.sign_out', 'auth.mfa_enrolled', 'auth.mfa_verified',
                      'auth.password_changed') then
    raise exception 'unknown auth event: %', p_action using errcode = '22023';
  end if;
  perform audit.record(p_action, 'user', auth.uid()::text, '{}'::jsonb);
end $$;

create function identity.check_role_change(p_user uuid, p_role text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if not exists (select 1 from identity.roles where key = p_role) then
    raise exception 'unknown role: %', p_role using errcode = '22023';
  end if;
  if p_user = auth.uid() then
    raise exception 'you cannot change your own roles' using errcode = '42501';
  end if;
  if p_role in ('admin', 'super_admin') then
    perform identity.require_permission('roles.grant_privileged');
  else
    perform identity.require_permission('roles.grant_basic');
  end if;
end $$;

create function public.grant_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.check_role_change(p_user, p_role);
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'unknown user' using errcode = '22023';
  end if;
  insert into identity.user_roles (user_id, role_key, granted_by)
  values (p_user, p_role, auth.uid())
  on conflict do nothing;
end $$;

create function public.revoke_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.check_role_change(p_user, p_role);
  if p_role = 'super_admin'
     and (select count(*) from identity.user_roles where role_key = 'super_admin') <= 1 then
    raise exception 'cannot remove the last super admin' using errcode = '42501';
  end if;
  delete from identity.user_roles where user_id = p_user and role_key = p_role;
end $$;

create function public.admin_list_users(p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, email text, display_name text, roles text[], created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('users.read');
  return query
    select u.id, u.email::text, p.display_name,
           coalesce(array_agg(ur.role_key order by r.rank) filter (where ur.role_key is not null), '{}'),
           p.created_at
    from identity.profiles p
    join auth.users u on u.id = p.id
    left join identity.user_roles ur on ur.user_id = p.id
    left join identity.roles r on r.key = ur.role_key
    group by u.id, u.email, p.display_name, p.created_at
    order by p.created_at desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

create function public.admin_list_audit_events(p_limit integer default 50, p_before_id bigint default null)
returns table (id bigint, occurred_at timestamptz, actor_id uuid, action text, target_type text,
               target_id text, ip inet, details jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform identity.require_permission('audit.read');
  return query
    select e.id, e.occurred_at, e.actor_id, e.action, e.target_type, e.target_id, e.ip, e.details
    from audit.audit_events e
    where p_before_id is null or e.id < p_before_id
    order by e.id desc
    limit least(greatest(p_limit, 1), 200);
end $$;

-- Lock down execute rights: Supabase grants execute on new public functions to
-- anon and authenticated by default.
revoke all on function public.my_access() from public, anon;
revoke all on function public.update_my_profile(text) from public, anon;
revoke all on function public.record_consent(text, text) from public, anon;
revoke all on function public.log_auth_event(text) from public, anon;
revoke all on function public.grant_role(uuid, text) from public, anon;
revoke all on function public.revoke_role(uuid, text) from public, anon;
revoke all on function public.admin_list_users(integer, integer) from public, anon;
revoke all on function public.admin_list_audit_events(integer, bigint) from public, anon;

grant execute on function public.my_access() to authenticated;
grant execute on function public.update_my_profile(text) to authenticated;
grant execute on function public.record_consent(text, text) to authenticated;
grant execute on function public.log_auth_event(text) to authenticated;
grant execute on function public.grant_role(uuid, text) to authenticated;
grant execute on function public.revoke_role(uuid, text) to authenticated;
grant execute on function public.admin_list_users(integer, integer) to authenticated;
grant execute on function public.admin_list_audit_events(integer, bigint) to authenticated;
