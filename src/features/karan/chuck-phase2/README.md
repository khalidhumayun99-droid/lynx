# CHUCK Phase 2 LYNX module

This directory is for the LYNX-side UI for CHUCK Phase 2.

Keep the heavy backend, collectors, analyst workers, schemas, tests, and D1 logic in the CHUCK repository. Only LYNX-specific UI, view models, and thin integration code should live here.

Planned route family:

- `/chuck`
- `/chuck/market-intelligence`
- future CHUCK Phase 2 pages under `/chuck/*`

Planned API family exposed to the LYNX frontend:

- `/api/chuck/*`

The backend service currently expected by the connector is the CHUCK Phase 2 API Worker:

`chph2-mi-api`

Do not wire this module into the shared LYNX app shell until the current production LYNX worker source has been synchronized back into GitHub. That prevents an older `src/worker.ts` from overwriting production-only functionality.
