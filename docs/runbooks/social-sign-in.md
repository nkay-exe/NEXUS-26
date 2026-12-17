# Social sign-in (Google, GitHub, Apple)

The login and sign-up pages show a "Continue with …" button for each provider that is
**enabled in the Supabase dashboard**. The app reads Supabase's public `/auth/v1/settings`
(cached five minutes), so a button appears or disappears without a redeploy.

## How it works

1. `GET /auth/oauth?provider=google&next=/dashboard` (a plain link) calls
   `signInWithOAuth` on the server. Supabase stores the PKCE code verifier in a cookie and the
   browser goes to the provider.
2. The provider returns to Supabase, which returns to `/auth/callback?code=…&next=…`.
3. The callback exchanges the code for a session, writes `auth.sign_in` to the audit log, then:
   - a **new** social account goes to `/auth/welcome` to accept the privacy notice, confirm 18+
     and pick a display name (the e-mail sign-up form collects these before the account exists);
   - staff without two-step verification in this session go to `/auth/mfa`, exactly as with
     password sign-in. Staff rights still require aal2 in the database.

E-mail confirmation and password-reset links keep using `/auth/confirm`.

If someone already has an e-mail account and signs in with Google or GitHub using the same
verified address, Supabase links the identity to the existing account (same roles, same MFA).

## Callback URLs

| Where | Value |
| --- | --- |
| Google / GitHub / Apple "redirect" or "callback" URL | `https://<project-ref>.supabase.co/auth/v1/callback` |
| Supabase › Authentication › URL Configuration › Redirect URLs | `https://<your-site>/auth/callback` (plus `http://localhost:3000/auth/callback` for local work) |

## Google

1. Google Cloud console › APIs & Services › OAuth consent screen: create it (External), app
   name NEXUS 26, scopes `openid`, `email`, `profile` only.
2. Credentials › Create credentials › OAuth client ID › Web application.
   Authorized redirect URI: the Supabase callback URL above.
3. Supabase › Authentication › Sign In / Providers › Google: enable, paste the client ID and
   client secret, save.

## GitHub

1. GitHub › Settings › Developer settings › OAuth Apps › New OAuth App.
   Homepage URL: your site. Authorization callback URL: the Supabase callback URL above.
2. Generate a client secret.
3. Supabase › Authentication › Sign In / Providers › GitHub: enable, paste the client ID and
   secret, save.

## Apple

Needs a paid Apple Developer Program membership (Services ID, key, team ID). The button is
already wired: it appears as soon as Apple is enabled in Supabase.

Client secrets are entered only in the Supabase dashboard; they never go into this repository
or into Vercel.
