# Security

NEXUS 26 is a personal project in early development. Report a vulnerability privately to the
repository owner (GitHub: @nkay-exe); do not open a public issue.

## Controls in place (Phase 2)

- Supabase Auth with e-mail confirmation, password rules (10+ characters, mixed case, digit),
  one-hour single-use reset links, built-in rate limits on sign-in, sign-up and verification.
- TOTP multi-factor authentication. Staff roles (reviewer, admin, super admin) grant nothing until
  the session is verified with MFA (`aal2`); this is enforced in the database.
- Row-level security on every table; tables are not exposed through the Data API.
- Append-only audit log (`audit.audit_events`): sign-ups, sign-ins, sign-outs, MFA events,
  password changes, role changes, consents. Updates, deletes and truncation are blocked by triggers
  for every database user.
- Content-Security-Policy with a per-request nonce, HSTS, frame blocking, no MIME sniffing.
- No server secrets in the app. CI scans git history for secrets and fails on known critical
  dependency vulnerabilities.

## Still required before anyone else signs in

See the "Minimum security before the first pilot" list in the architecture proposal and
[docs/phase-2-acceptance.md](docs/phase-2-acceptance.md): legal review of the privacy notice,
retention periods, breach response plan, Data Protection Commission registration, and a restore
rehearsal on the hosted staging project.
