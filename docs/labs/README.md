# Network labs (stages 1 and 2)

Interactive labs where learners build a network on a bench, send pings, and watch every frame.

- **Simulator**: `src/modules/netsim/engine.ts`. Pure TypeScript, deterministic, runs in the browser
  (animation) and on the server (grading). Models switch MAC learning and flooding (IEEE 802.1D),
  ARP with the RFC 826 merge rule and queued packets (RFC 1122 2.3.2.2), IPv4 forwarding with
  longest-prefix match and TTL (RFC 791, RFC 1812), and ICMP echo, destination unreachable and time
  exceeded (RFC 792), port unreachable, and no ICMP error about an ICMP error (RFC 1812 4.3.2.7).
  Stage 2 adds router static routes, traceroute (echo probes with TTL 1 to 8, loop detection) and DNS
  name lookups (A records over UDP 53, NXDOMAIN; RFC 1034, RFC 1035). Not modelled: recursive DNS,: VLANs, spanning tree, ARP ageing, IP options. A switching loop is
  reported as a broadcast storm.
- **Labs**: `src/modules/netsim/labs.ts` (tasks and checks) and `answers.ts` (answer keys, server only).
  `first-network`, `mac-learning`, `default-gateway`; stage 2: `static-routes`, `traceroute-loop`,
  `dns-lookup`. `lockedAddresses` fixes a device's addresses while leaving its routes or DNS settings
  editable.
- **Grading and saving**: `saveLab` in `actions.ts` validates the network, rejects added, removed,
  renamed or locked-device changes, replays the ping history, re-runs every check, marks the answers
  and calls `learning_save_sim_lab`. The workbench also saves quietly each time a task is completed.
- **Database**: `supabase/migrations/20261221000200_network_labs_stage2.sql` adds the stage 2 slugs to
  both lab constraints. `supabase/migrations/20261220000100_network_labs.sql` adds `learning.sim_lab_progress`
  (own rows only) and widens `learning.lessons.lab` so lessons can link to the new labs.

Known limit: like `learning_record_lab`, the save function trusts the results the server action sends,
so a learner who calls the database function directly could mark their own progress. It records
progress, not a certification.

## Tests

- `npx vitest run --project unit src/modules/netsim`: simulator and lab checks.
- `npm run test:db`: includes the `network labs` suite.
- `node e2e/labs-flow.mjs`: full browser walkthrough of all six labs against `npx supabase start`.
