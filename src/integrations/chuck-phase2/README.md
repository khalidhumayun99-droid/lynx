# CHUCK Phase 2 connector

This folder is the boundary between LYNX and the CHUCK Phase 2 backend.

The preferred production design is a Cloudflare Worker service binding:

```jsonc
{
  "services": [
    {
      "binding": "CHUCK_PHASE2",
      "service": "chph2-mi-api"
    }
  ]
}
```

LYNX can then proxy a stable route family such as `/api/chuck/*` to the CHUCK Phase 2 Worker without copying CHUCK backend code into LYNX.

## Why this boundary exists

- Karan can keep building Phase 2 in `KaranBarua01/CHUCK`.
- Humayun can keep building Domain Engine in this repository.
- Each backend can deploy independently.
- LYNX stays one website.
- Shared code changes are reduced to a small connector and the app shell.

## Important

The service binding and proxy route are intentionally not enabled yet. The Cloudflare production LYNX worker currently contains logic that is newer than `src/worker.ts` in GitHub. Production must be synchronized first, then this connector can be wired into the recovered worker source safely.
