# Karan-owned LYNX features

This folder is the safe development area for Karan's LYNX-facing work.

## Rules

- Karan-owned UI/features should live under this folder.
- CHUCK Phase 2 backend implementation stays in `KaranBarua01/CHUCK`.
- LYNX should consume CHUCK Phase 2 through a connector/API instead of copying the full CHUCK backend into this repository.
- Humayun's Domain Engine code should not depend on implementation details inside this folder.
- Shared files such as `src/worker.ts`, `wrangler.jsonc`, the app shell, and global navigation require review from both developers.

## Initial module

`chuck-phase2/` is reserved for the LYNX UI and presentation layer for CHUCK Phase 2.

The backend source of truth remains:

`KaranBarua01/CHUCK -> phase2-market-intelligence/`
