# 2. Supabase Auth, roles as data, MFA required for staff rights

Date: 2026-12-16 · Status: accepted

## Context
The proposal requires MFA for reviewer and admin accounts and four MVP roles (learner, reviewer,
admin, super admin), with permissions checked on the server and again by the database.

## Decision
- Supabase Auth handles passwords, e-mail confirmation, reset links and TOTP MFA.
- Roles, permissions and their mapping are rows in `identity.*`, seeded by migration.
- `identity.current_permissions()` counts a staff role (`roles.is_staff`) only when the JWT `aal`
  claim is `aal2`. A staff member without MFA has learner rights only. The app shows them an MFA
  prompt; the database enforces it regardless of the app.
- Role changes happen only through `public.grant_role` / `public.revoke_role`: admins grant learner
  and reviewer; only super admins grant admin and super admin; nobody changes their own roles; the
  last super admin cannot be removed. A trigger audits every role change from any path.
- The first super admin is created with one SQL statement in the Supabase SQL editor (see README).

## Consequences
TOTP setup is needed for every staff account. Phone MFA (a paid Supabase add-on) is not used.
