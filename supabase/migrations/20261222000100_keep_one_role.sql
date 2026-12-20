-- Every account keeps at least one role.
--
-- An account with no role has no permissions at all, so it cannot even record
-- its privacy consent and is stuck at "finish creating your account" with no
-- way forward. revoke_role now refuses to remove an account's last role; to
-- change someone's only role, grant the new one first, then revoke the old one.

create or replace function public.revoke_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform identity.check_role_change(p_user, p_role);
  if p_role = 'super_admin'
     and (select count(*) from identity.user_roles where role_key = 'super_admin') <= 1 then
    raise exception 'cannot remove the last super admin' using errcode = '42501';
  end if;
  if exists (select 1 from identity.user_roles where user_id = p_user and role_key = p_role)
     and (select count(*) from identity.user_roles where user_id = p_user) <= 1 then
    raise exception 'cannot remove an account''s only role' using errcode = '42501';
  end if;
  delete from identity.user_roles where user_id = p_user and role_key = p_role;
end $$;

revoke all on function public.revoke_role(uuid, text) from public, anon;
grant execute on function public.revoke_role(uuid, text) to authenticated;
