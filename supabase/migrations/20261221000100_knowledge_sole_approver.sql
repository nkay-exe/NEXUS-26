-- Own content: let the only person who can approve knowledge approve their own reviewed work straight away.
-- While a second approver exists, the second-person rule (or the 48-hour re-read) still applies.
-- Rules, newest first:
--   official, open: single_human.
--   own content, different person: own:second_person.
--   own content, same person, nobody else holds knowledge.approve: own:sole_approver.
--   own content, same person, 48 hours after review: own:cooling_off_reread.

create or replace function knowledge.approval_rule(p_version uuid, p_approver uuid) returns text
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
  if p_approver is not null and not exists (
    select 1
    from identity.user_roles ur
    join identity.role_permissions rp on rp.role_key = ur.role_key
    where rp.permission_key = 'knowledge.approve' and ur.user_id <> p_approver
  ) then
    return 'own:sole_approver';
  end if;
  if v.reviewed_at <= now() - interval '48 hours' then
    return 'own:cooling_off_reread';
  end if;
  return null;  -- not yet allowed
end $$;
