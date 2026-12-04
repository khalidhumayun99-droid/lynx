# LYNX Progressive Intelligence — Phase 3: unified workspace layout

2026-12-04. Based on the approved progressive Clients design and the live Acro workspace screenshot. Phase 2 campaign execution is already deployed in Worker v333.

## Design contract

- A single responsive viewport budget at the authenticated shell: 16–28 px horizontal gutters, 20 px desktop top spacing, no 1360 px shell cap or duplicate page padding in native workspace roots.
- 216 px contextual rail, 48 px collapsed rail, 18 px content gap; tablet adapts and mobile stacks the rail above content. Client directory scrolls with the rail rather than creating a nested scroll region.
- Existing desktop Story navigation is reused for authenticated operational routes; native mobile Story dock and legacy mobile launcher remain. Search exposes only the existing authorized destinations and Story primary links. Sidebar preferences remain scoped to employee, role and workspace.
- Native PM meeting/campaign registers, SDR production/meeting sections, ATL/TL management, COE/APM personal sections, Admin overview/audited changes/registers and COE Intelligence views use the common contextual rail. Simple reports need no additional rail.
- Existing velvet, themes, accessibility, tables, calculations, role grants, campaign workflows, unsaved-edit guards and data paths are preserved. Login, personal home, chooser, immersive chat, COE presentation mode and legacy preview retain focused or specialized layouts.

## Release acceptance

Run the existing shared-shell, operations and release-integrity checks and the exact candidate Cloudflare build. Authenticated browser fixtures verify desktop header, viewport geometry at 1440/1650/1920, recovered width on collapse, non-nested client scroll, keyboard search, section focus, mobile layout and existing role actions. The exact merged main build must pass before promotion. Preserve bindings and rollback version. Real employee-session visual acceptance is a separate live check; no production test records or data mutation.

This is a presentation release, not the Phase 4 intelligence engine. It does not rewrite every legacy report or change access rights, backend storage, tasks or campaign state.
