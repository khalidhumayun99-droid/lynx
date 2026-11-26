# LYNX OG Stage 1 — identity and appearance

Scope: frontend only; original SlackOtpGate handlers, session validation, role checks, request payloads and backend flags remain intact. No production deployment is authorized.

- Eleven stepped palettes, custom accent, tint, velvet grain, pointer aura, motion preferences and browser-local persistence.
- Reusable OgAppearanceProvider/OgSurface/Appearance Studio. Stage 1 styles are scoped to the login; the shell and workspace conversion are Stage 2/3.
- Magnetic search uses only existing directory results after typing; fictional ambient names at rest are non-interactive. This avoids putting the real directory on display at rest, but is NOT a fix for any underlying directory enumeration risk. Review directory access before release.
- Visible name matches are selectable with mouse, keyboard or the mobile/list fallback; real OTP start and verify remain in SlackOtpGate. OTP is one native input with eight visual indicators.
- Hosted root redirects to /Login; existing status flag remains authoritative. Localhost legacy demo entry is preserved for compatibility. /DomainEngine preserves legacy domain destination, and the legacy dock points there. Existing direct-route permission decisions are unchanged.
- Stage 4 adaptive luminous logo intentionally excluded. Temporary existing typographic brand.
- No fake successful OTP, external requests for textures, new Worker, DB, or authorization grants.

Verification before merge: run npm run build and test:og, verify all 11 palette steps, mobile/keyboard/reduced motion, status enabled/disabled, login/OTP invalid/expired/429, deep links, logout, legacy Domain Engine path, and verify no extra employee fields exposed. Browser QA and real authorized OTP acceptance required. Do not deploy until approved.

Validation follow-up: found 2/330 mid-dark contrast failures with bright accents, fixed by constraining surface luminance before resolving foreground colors; local Node checks passed 330 representative combinations and 7,128 RGB-grid combinations including tinted soft surfaces. Existing start/verify/logout handlers were compared byte-for-byte against main and match. Legacy Domain Engine sibling deep links and SIR selection now target explicit routes. Full repository build and browser OTP acceptance still pending.
