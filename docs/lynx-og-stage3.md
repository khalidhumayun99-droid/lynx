# LYNX OG Stage 3 — workspace appearance migration

Status: initial source implementation only. Stage 1/2 draft PR #116's five GitHub workflows concluded failure with no reported job steps; job logs returned BlobNotFound. This is a validation blocker, not evidence of a specific compilation error. Do not merge or deploy until full build and browser QA pass.

- All routes already wrapped by the Stage 2 OG shell inherit the workspace-scoped palette adapter. Existing React pages, data calls, state, workflows, controls and permission logic are retained.
- Scope: Domain Engine and prospecting utilities, COE Operations, Insights/SDR/ATL, SDRTL, Admin Control and roster, Championship/Performance/Client360/Race/Operations Control, Market and Client Intelligence, SDR Chat, existing workspace chooser and legacy records/utility pages.
- Shared neutral and indigo class mapping follows darkness and accent. Meaningful status colors and separate chart series are preserved. Market Intelligence's independent material palette now uses the OG tokens.
- SAGI's existing sandboxed iframe receives an independent validated appearance-only palette, not identity or permission information. Existing aggregate-only feed, source labels, calculations, downloads and sandbox flags stay unchanged.
- The legacy chooser receives an OG surface and settings rather than a new login flow. The hosted root/login and permission gate decisions are unchanged.
- Stage 4 adaptive luminous logo intentionally excluded.
- CSS migration is initial coverage: some bespoke inline colors and component-level visual details may still require browser inspection; no claim of pixel-perfect completion or WCAG certification.
- New tests cover semantic colors and the SAGI appearance contract. Full repository build and actual OTP/desktop/mobile tests remain pending. No new Worker, dependency, DB, feature activation, secret, or production mutation.

Acceptance: run npm run test:og, npm run build, existing integration browser tests and real authorized OTP. Visit each workspace at 0/40/50/100% darkness with default, very light and very dark accents. Verify all form actions, status badges, grids, chart legends and SAGI filters/CSV/iframe sizing. Preserve existing release flags. Review any remaining hardcoded style exceptions before merge.
