# LYNX Insights

SDR Insights lives here: `insights/` in the LYNX repository.

- `page.tsx` renders the read-only SDR Insights landing screen.
- `dashboards/catalog.ts` is the registry for future dashboards.
- `dashboards/<dashboard-slug>/` will hold each dashboard's own UI, tests, and documentation after its scope is approved.

The initial library is intentionally empty. No data fetching, existing CHUCK command execution, D1 or R2 access, Workers AI calls, new Worker bindings, or new permissions are part of this change.

The SDR routes are `/SDR` (workspace), `/SDRChat` (unchanged chat), `/SDR/Insights` (dashboard library), and `/SDR/MindMap` (blank canvas). A future dashboard can be linked from the catalog once its route and secure server-side data contract are explicitly defined.

**Production safeguard:** LYNX's production Worker may differ from `src/worker.ts`. Do not deploy this repository to production until live/source parity and protected access policies have been verified by the LYNX owners.
