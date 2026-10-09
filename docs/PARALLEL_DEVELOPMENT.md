# LYNX parallel development model

LYNX is one product, but Karan and Humayun can develop different areas independently.

## Source-of-truth split

### Humayun
Repository: `khalidhumayun99-droid/lynx`

Primary ownership:
- Domain Engine
- prospecting UI
- client/campaign/suppression/QBO views currently in LYNX
- current LYNX application shell

### Karan
Repository: `KaranBarua01/CHUCK`

Primary ownership:
- CHUCK Phase 2 backend
- market-intelligence API
- collector
- analyst
- Phase 2 database/contracts/tests

LYNX-specific Karan UI belongs in:

`src/features/karan/`

The LYNX-to-CHUCK integration boundary belongs in:

`src/integrations/chuck-phase2/`

## Deployment model

There are two manual GitHub Actions workflows.

### 1. Deploy CHUCK Phase 2

Workflow: `Deploy CHUCK Phase 2`

It checks out Karan's private CHUCK repository and deploys only the selected Phase 2 Worker:

- API
- Collector
- Analyst
- All three

This does not modify or deploy the LYNX website.

### 2. Deploy LYNX

Workflow: `Deploy LYNX`

It builds and deploys this repository to the Cloudflare Worker named `lynx`.

A Cloudflare Worker deployment is atomic. It is not possible to deploy only one folder into the existing `lynx` Worker. Therefore Karan's LYNX-facing changes must first be merged into a LYNX branch, then the whole tested LYNX build is deployed.

## Recommended sequence

1. Build and test CHUCK Phase 2 in `KaranBarua01/CHUCK`.
2. Run `Deploy CHUCK Phase 2` and choose the required component.
3. Build the small LYNX-facing feature under `src/features/karan/`.
4. Connect it through `src/integrations/chuck-phase2/`.
5. Merge the LYNX change after review.
6. Run `Deploy LYNX`.

This keeps the large CHUCK codebase in Karan's repository and only adds the pieces LYNX actually needs.

## Required GitHub secrets

The LYNX repository needs:

- `CLOUDFLARE_API_TOKEN` — deploy permission for the relevant Workers.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID.
- `KARAN_REPO_TOKEN` — a fine-grained GitHub token with read-only access to `KaranBarua01/CHUCK`.

Do not put tokens in source files or workflow YAML.

## Branch rules

Recommended:
- Humayun: `humayun/<feature>`
- Karan LYNX work: `karan/<feature>`
- Karan CHUCK Phase 2 work remains in the CHUCK repository's Phase 2 branches.
- `main` should only contain reviewed, deployable LYNX code.

## Shared files

These are integration-critical and should be reviewed by both developers:

- `src/worker.ts`
- `wrangler.jsonc`
- app routing/navigation
- shared types
- deployment workflows

## Production-source warning

As of this architecture setup, the live Cloudflare LYNX Worker contains functionality that is newer than the GitHub `src/worker.ts`, including verification/R2 logic seen in the Cloudflare editor.

Do not run the `Deploy LYNX` workflow against `main` until the live production Worker source/configuration has been synchronized back into GitHub. Doing so could replace newer production backend logic with the older GitHub copy.
