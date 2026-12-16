# Environments: local, staging, production

All on free tiers while NEXUS 26 is a personal project.

| Environment | Database and auth | Web app |
| --- | --- | --- |
| Local | `npx supabase start` (Docker) | `npm run dev` |
| Staging | Supabase Free project `nexus26-staging` | Vercel preview deployments |
| Production | Supabase Free project `nexus26-production` | Vercel production deployment |

Supabase Free allows two active projects and pauses a project after a week without activity.

## 1. Create the two Supabase projects (you do this; keys never go in chat)

For each project, in the Supabase dashboard:

1. Create the project in the region nearest to where you and your learners are (Supabase does not
   offer an African region at the time of writing; compare the list when you create it). Save the
   database password in a password manager.
2. **Authentication > Sign In / Providers > Email**: enable "Confirm email"; enable "Secure
   password change".
3. **Authentication > Policies (Passwords)**: minimum length 10; require lowercase, uppercase and
   digits.
4. **Authentication > Multi-Factor**: TOTP (app authenticator) enrollment and verification enabled.
   Leave phone MFA off (it is a paid add-on).
5. **Authentication > URL Configuration**: Site URL = the app URL for that environment
   (staging: your Vercel preview URL or `http://localhost:3000`; production: your production URL).
   Add `http://localhost:3000/**` to redirect URLs on staging only.
6. **Authentication > Emails > Templates**: replace the "Confirm signup" and "Reset password"
   templates with `supabase/templates/confirmation.html` and `recovery.html`. The links must go to
   `/auth/confirm?token_hash=...`, which the app verifies on the server.
7. **Authentication > Rate Limits**: keep the defaults or lower them.
8. **Data API**: exposed schemas should be only `public` (and `graphql_public`). Do not add
   `identity` or `audit`.

Settings in `supabase/config.jsonc` apply to the local stack only; the hosted projects need the
steps above. Supabase's built-in e-mail sender has a very low hourly limit; that is fine for one
person. Add a custom SMTP sender before inviting testers.

## 2. Apply the migrations

```bash
npx supabase login
npx supabase link --project-ref <staging-ref>
npx supabase db push          # applies supabase/migrations
```

Repeat for production only after staging works.

## 3. Vercel

Import the GitHub repository in Vercel (Hobby plan). Set these environment variables, using the
staging values for "Preview" and the production values for "Production":

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys (publishable, starts `sb_publishable_`) |
| `NEXT_PUBLIC_SITE_URL` | The deployment's own URL |

Never add the secret (`sb_secret_...`) or service role key to the app; it does not need one.

## 4. First super admin

After signing up and confirming on the deployed app, run in the Supabase SQL editor:

```sql
insert into identity.user_roles (user_id, role_key)
select id, 'super_admin' from auth.users where email = 'you@example.com';
```

Sign out and back in, then set up two-step verification when asked.
