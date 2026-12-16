-- Row counts and integrity checks to compare source and restored databases.
select 'auth.users' as item, count(*)::text as value from auth.users
union all select 'auth.mfa_factors', count(*)::text from auth.mfa_factors
union all select 'identity.profiles', count(*)::text from identity.profiles
union all select 'identity.user_roles', count(*)::text from identity.user_roles
union all select 'identity.consents', count(*)::text from identity.consents
union all select 'audit.audit_events', count(*)::text from audit.audit_events
union all select 'audit.max_id', coalesce(max(id), 0)::text from audit.audit_events
union all select 'users_without_profile', count(*)::text
  from auth.users u left join identity.profiles p on p.id = u.id where p.id is null
union all select 'super_admins', count(*)::text from identity.user_roles where role_key = 'super_admin'
order by item;
