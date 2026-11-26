# LYNX OG Stage 2 — shared shell and navigation

- Shared header, Appearance Studio, bottom-center Motion Hub, category panel, search, keyboard controls, favorites, recent workspaces, profile menu and responsive styles.
- Authenticated destinations are based on existing employee-home permissions and the existing SDRTL access probe, not browser-selected roles or saved links. The employee roster remains admin-only in the UI. Existing backend checks and feature flags remain unchanged. No Championship / Client360 / SAGI flags activated.
- Existing legacy SIR and SDR routes retain a separate presentation navigation scope. The original chooser is now available at /Workspaces; root remains hosted Login. Legacy access and API security are unchanged.
- Shared semantic Tailwind tokens scoped to OG shell; existing status colors stay intact. Data-heavy pages with hardcoded colors and local module navigation are Stage 3 work. No new assistant actions or APIs. Stage 4 logo deliberately deferred.
- My Workspace shows verified employee identity and existing available workspaces only; no fictitious KPIs.
- Favorites/recent routes browser-local and scope-filtered. No preference or browser storage grants access.
- Verification required: npm run test:og, npm run build, original browser navigation, real OTP/role/deep-link acceptance, keyboard and mobile check. Source-only draft; no deployment or merge until verified.

Validation: exact Git blob copies of navigation.ts and its four tests pass under Node 22; exact theme.ts and navigation.ts pass strict TypeScript standalone checking. Existing explicit route paths all remain present and existing OTP start/verify/logout handlers and fetch endpoints remain byte-identical / unchanged. Scope legacy presentation menus immediately by current route, retain existing workspace chooser from profile, and avoid overriding legacy control font sizes. Full app build and browser acceptance pending.
