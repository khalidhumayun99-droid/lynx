# Manual branch cleanup — older than 30 days

Repository: khalidhumayun99-droid/lynx | Snapshot: 2026-12-08 | Conservative cutoff: strictly before 2026-11-08 00:00 UTC.

**Read-only checklist; no deletion has been performed. Do not delete by age alone.** Keep `main` and `archive/history-2026-12-08-do-not-merge` permanently. The archive contains verified Git ancestry for these candidates, not merely a SHA list. It is not a deployable branch. No PR should be opened from it.

## First batch: 35 candidate branches

Every listed branch had its original archived head SHA rechecked, is not protected, has no open head/base PR and is not in the known workflow-reference hold list. Age evidence is a merged PR timestamp strictly before the cutoff (conservative proof that the exact head existed then) or a verified commit date for a branch already contained in main. These checks do not prove that an old branch is unused by every external system.

**Before each deletion:** verify branch name and current SHA, no running/queued Actions job uses that branch, no release/preview/deployment or external workflow requires it, and the archive remains intact. Current GitHub Actions status-filter responses reported nonzero active counts but returned empty run arrays; the most recent 100 unfiltered runs showed no active jobs. The connector did not expose the GitHub deployments collection. Core Cloudflare Workers Builds were previously verified to use main and version uploads; historical previews and manual dependencies must still be confirmed. Therefore these are conditional candidates, not blanket authorization or an unconditional safety certificate.

[Open branches](https://github.com/khalidhumayun99-droid/lynx/branches) · [Actions](https://github.com/khalidhumayun99-droid/lynx/actions) · [Open PRs](https://github.com/khalidhumayun99-droid/lynx/pulls)

| Done | Exact branch name | Head SHA | Age evidence (UTC) | Proof |
|---|---|---|---|---|
| ☐ | `setup/parallel-development` | `2ef6c18584a1462fc1f94d53a9a282568937d998` | 2026-10-09 | [PR #1](https://github.com/khalidhumayun99-droid/lynx/pull/1) merged |
| ☐ | `karan/market-analytics-shell` | `c9d46daf33fee8f9b7d0295fd5cfd2cfb931b575` | 2026-10-09 | [PR #2](https://github.com/khalidhumayun99-droid/lynx/pull/2) merged |
| ☐ | `deploy/dedicated-workers-20261013` | `79334d2431839208266000e1ac5ce36f8a0d38cc` | 2026-10-14 | [PR #3](https://github.com/khalidhumayun99-droid/lynx/pull/3) merged |
| ☐ | `karan/sdr-chat-workflow-handoff` | `3978a15adeeab383367d14f99e181c7d51f02394` | 2026-10-14 | [PR #4](https://github.com/khalidhumayun99-droid/lynx/pull/4) merged |
| ☐ | `karan/sdr-chat-cqi-echo-binding` | `cc5bee0d7aa29ac7bab6dabea3fb3c1417e040d9` | 2026-10-14 | [PR #5](https://github.com/khalidhumayun99-droid/lynx/pull/5) merged |
| ☐ | `karan/sdr-chat-cqi-connection-probe` | `b907199a4276250e1e6415dbeb2c56350cb13435` | 2026-10-14 | [PR #6](https://github.com/khalidhumayun99-droid/lynx/pull/6) merged |
| ☐ | `karan/sdr-chat-secure-github-release` | `6ccd96e7e94093d6dcc0db19475138df1bec107e` | 2026-10-14 | [PR #7](https://github.com/khalidhumayun99-droid/lynx/pull/7) merged |
| ☐ | `karan/sdr-chat-review-preview-ui` | `46e8662012bb0cf5c64e0057c398be901601575f` | 2026-10-14 | [PR #8](https://github.com/khalidhumayun99-droid/lynx/pull/8) merged |
| ☐ | `karan/cqi07-access-approved-answer-gateway` | `0dda353bb7aaab001870d0f81206a46eb53fd2b5` | 2026-10-15 | [PR #9](https://github.com/khalidhumayun99-droid/lynx/pull/9) merged |
| ☐ | `karan/lynx-unified-sdr-market-integration-20261015` | `ad8b5b20b6dc5d7b4764ecc647e5820fa9e6e20e` | 2026-10-15 | [PR #16](https://github.com/khalidhumayun99-droid/lynx/pull/16) merged |
| ☐ | `karan/domain-engine-live-ui-v1` | `e16ac1785a6ae43bb52dbed8cbbfeb651958bac5` | 2026-10-16 | [PR #18](https://github.com/khalidhumayun99-droid/lynx/pull/18) merged |
| ☐ | `karan/domain-engine-v2-ui` | `4f2a04144bd0400cd9cfc7cc7263a345ce7825d0` | 2026-10-16 | [PR #19](https://github.com/khalidhumayun99-droid/lynx/pull/19) merged |
| ☐ | `karan/bremer-client-intelligence-20261019` | `d8e4ba92d41ca0899e1f9c44220730c1d0d81215` | 2026-10-19 | [PR #20](https://github.com/khalidhumayun99-droid/lynx/pull/20) merged |
| ☐ | `karan/market-intelligence-soft-neo-20261019` | `ef80c93ba8ca56cef5acff31a4cd2e581c6687ad` | 2026-10-19 | [PR #21](https://github.com/khalidhumayun99-droid/lynx/pull/21) merged |
| ☐ | `mi-03-private-gateway-20261022` | `02408f95c966618a6ccf4aba83b00b66b8ed1738` | 2026-10-22 | [PR #23](https://github.com/khalidhumayun99-droid/lynx/pull/23) merged |
| ☐ | `karan/domain-engine-v3-quickadd-release-20261022` | `aaaeceb96154f83f7e3fcf21667b5a4cbf40dce0` | 2026-10-22 | [PR #25](https://github.com/khalidhumayun99-droid/lynx/pull/25) merged |
| ☐ | `mi-04-five-section-intelligence-hub-20261023` | `b2fa3cff299ce263dc497b6a333f1c96f0c65358` | 2026-10-22 | [PR #26](https://github.com/khalidhumayun99-droid/lynx/pull/26) merged |
| ☐ | `mi-05-paginated-evidence-explorer-20261023` | `abe5ec4e12f12ece7735005f378f0a823df5877b` | 2026-10-23 | [PR #27](https://github.com/khalidhumayun99-droid/lynx/pull/27) merged |
| ☐ | `karan/domain-engine-default-xlsx-clarity-20261026` | `9593e3470ed41b0691370566579c18e7b15c8e6a` | 2026-10-26 | [PR #28](https://github.com/khalidhumayun99-droid/lynx/pull/28) merged |
| ☐ | `karan/domain-mapping-upload-feedback-20261026` | `65f503e1a51b78e7fd97da4da55e0709a642e878` | 2026-10-26 | [PR #29](https://github.com/khalidhumayun99-droid/lynx/pull/29) merged |
| ☐ | `feature/coe-ops-shared-page-20261027` | `576a55c176577b0b149aa8b5d06a2b984c4bb748` | 2026-10-27 | [PR #32](https://github.com/khalidhumayun99-droid/lynx/pull/32) merged |
| ☐ | `audit/enable-live-lynx-readonly-check-20261027` | `062a3f9aae1cdb72f823df2da724b110d324f63c` | 2026-10-27 | [PR #33](https://github.com/khalidhumayun99-droid/lynx/pull/33) merged |
| ☐ | `release/coe-ops-staged-version-20261027` | `c62d451afd1c23241415ab3585c18c3944d66a43` | 2026-10-27 | [PR #35](https://github.com/khalidhumayun99-droid/lynx/pull/35) merged |
| ☐ | `audit/lynx-backend-source-parity-20261027` | `5e4f1c50ed079ef873ce291acda2a678a5d66bdf` | 2026-10-27 | [PR #37](https://github.com/khalidhumayun99-droid/lynx/pull/37) merged |
| ☐ | `feature/coe-ops-no-key-access-20261027` | `32f08a7a7a9c4b47555a88d4080691494b16abb5` | 2026-10-27 | [PR #38](https://github.com/khalidhumayun99-droid/lynx/pull/38) merged |
| ☐ | `fix/coe-ops-service-binding-20261027` | `afdcf282e00b786af43493d96254f18d9a465547` | 2026-10-27 | [PR #39](https://github.com/khalidhumayun99-droid/lynx/pull/39) merged |
| ☐ | `fix/coe-ops-canonical-access-url-20261027` | `e70d846b0fc54fe87ba0b2740250ba9dfa3ebde0` | 2026-10-27 | [PR #40](https://github.com/khalidhumayun99-droid/lynx/pull/40) merged |
| ☐ | `cleanup/remove-coe-ops-pilot-20261027` | `34f65e146353a357c53ea6345e2f73cbeba43916` | 2026-10-27 | [PR #41](https://github.com/khalidhumayun99-droid/lynx/pull/41) merged |
| ☐ | `cleanup/remove-coe-ops-ui-20261027` | `1f841116724ceae7fa2bdaf28d373fa6b34ea0b0` | 2026-10-27 | [PR #42](https://github.com/khalidhumayun99-droid/lynx/pull/42) merged |
| ☐ | `humayun/operations-hub-foundation-20261102` | `5c20880d2f6e6cf4b1e2f35be2277bc1b0f77c64` | 2026-11-02 | [PR #43](https://github.com/khalidhumayun99-droid/lynx/pull/43) merged |
| ☐ | `humayun/operations-hub-isolated-preview-20261103` | `72bc7d27c81b4f010beb0fbae39f0fb137f2677f` | 2026-11-03 | [PR #44](https://github.com/khalidhumayun99-droid/lynx/pull/44) merged |
| ☐ | `humayun/ops-preview-access-diagnostics-20261103` | `07c25495bbb8f81cba293adaac05731f97de126d` | 2026-11-03 | [PR #45](https://github.com/khalidhumayun99-droid/lynx/pull/45) merged |
| ☐ | `feature/coeops-route-full-operations-hub` | `8d67c56ae6d978aa55e2f45e8cd60d25ff3a005d` | 2026-11-04 | [PR #46](https://github.com/khalidhumayun99-droid/lynx/pull/46) merged |
| ☐ | `feature/lynx-release-preserve-mi-coeops-20261104` | `53d7b028f34041e0591f53aff5d146f52aff49cc` | 2026-11-04 | [PR #48](https://github.com/khalidhumayun99-droid/lynx/pull/48) merged |
| ☐ | `release/coeops-production-safe-20261104` | `1aad8a64e24849e11c0d4c11b462a81d847822b9` | 2026-11-04 | [PR #49](https://github.com/khalidhumayun99-droid/lynx/pull/49) merged |

## Keep / hold: 54 original branches + archive

Do not delete these, irrespective of age. Some contain substantial unmerged work or explicit workflow references. Any new branch absent from this snapshot must be investigated separately.

| Branch | Reason | Open PRs |
|---|---|---|
| `archive/history-2026-12-08-do-not-merge` | Permanent recovery anchor | — |
| `audit/coe-ops-live-drift-details-20261027` | KEEP_UNRECONCILED | — |
| `audit/coeops-live-parity-20261104` | KEEP_UNRECONCILED | — |
| `audit/lynx-live-assets-parity-20261027` | KEEP_UNRECONCILED | — |
| `codex/mi06-09-gap-completion-20261029` | KEEP_UNRECONCILED | — |
| `deploy/market-analytics-live-assets` | KEEP_UNRECONCILED | — |
| `diagnostic/chuck-management-login-500-20261112` | KEEP_UNRECONCILED | — |
| `diagnostic/sagi-production-parity-20261112` | KEEP_UNRECONCILED | — |
| `feat/admin-control-completion-safe-20261114` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/admin-control-full-access-20261114` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/admin-control-governed-changes-20261113` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/admin-control-qbo-audited-write-20261113` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/admin-control-qbo-record-inspector-20261113` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/admin-control-ui-20261111` | KEEP_OPEN_PR | #53 |
| `feat/atl-cluster-intelligence` | KEEP_OPEN_PR | #51 |
| `feat/championship-step07-performance-sagi-20261118` | KEEP_UNRECONCILED | — |
| `feat/chuck-insights-activation-readiness-20261111` | KEEP_OPEN_PR | #55 |
| `feat/chuck-pilot-workspace-codes-20261111` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/lynx-slack-otp-login-20261113` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/qbo-admin-edit-delete-contract-20261113` | HOLD_WORKFLOW_REFERENCE | — |
| `feat/sdr-insights-workspace-selector-20261111` | KEEP_OPEN_PR | #52 |
| `feat/super-admin-lite-management-20261118` | KEEP_UNRECONCILED | — |
| `feature/recorded-client-id-storage-compatibility-20261201` | KEEP_OPEN_PR | #158 |
| `feature/story-operational-workbench-20261202` | KEEP_OPEN_PR | #174 |
| `fix/story-superadmin-workspace-access-20261204` | KEEP_OPEN_PR | #205 |
| `integration/lynx-dashboards-admin-20261111` | HOLD_WORKFLOW_REFERENCE | — |
| `karan/coe-ops-local-test-20261026` | KEEP_OPEN_PR | #31 |
| `karan/cqi07-public-dpi-readonly-15m-sessions` | KEEP_OPEN_PR | #12 |
| `karan/cqi07-sdr-access-session-ui` | KEEP_UNRECONCILED | — |
| `karan/domain-engine-access-v1` | KEEP_UNRECONCILED | — |
| `karan/domain-engine-workbook-v3` | KEEP_OPEN_PR | #24 |
| `karan/lynx-approved-prod-release-20261015` | KEEP_UNRECONCILED | — |
| `karan/lynx-market-intelligence-guided-offline` | KEEP_OPEN_PR | #13 |
| `karan/lynx-market-intelligence-page` | KEEP_OPEN_PR | #13, #11 |
| `karan/lynx-pr16-preview-deploy-20261015` | KEEP_UNRECONCILED | — |
| `karan/lynx-sdr-mi-routes-mobile-dock-20261015` | KEEP_OPEN_PR | #15 |
| `karan/pm-register-source-updates-20261207` | KEEP_OPEN_PR | #219 |
| `karan/sdr-workspace-insights-ui-20261110` | KEEP_OPEN_PR | #50 |
| `main` | KEEP_MAIN | #219, #205, #174, #158, #133, #65, #55, #53, #52, #51, #50, #31, #24, #15, #12, #11 |
| `mi-06-cases-feedback-source-20261023` | KEEP_UNRECONCILED | — |
| `ops/admin-control-live-readiness-20261113` | KEEP_UNRECONCILED | — |
| `ops/check-otp-directory-20261113` | KEEP_UNRECONCILED | — |
| `ops/sagi-lynx-dispatch-20261112` | KEEP_UNRECONCILED | — |
| `ops-canonical-mappings-20261127` | KEEP_OPEN_PR | #133 |
| `preview/story-role-experience-20261202` | KEEP_UNRECONCILED | — |
| `release/admin-control-readonly-enable-20261113` | KEEP_OPEN_PR | #65 |
| `release/chuck-management-hmac-auth-recovery-20261112` | KEEP_UNRECONCILED | — |
| `release/chuck-management-live-20261112` | KEEP_UNRECONCILED | — |
| `release/chuck-management-login-fix-20261112` | KEEP_UNRECONCILED | — |
| `release/chuck-management-secrets-provision-20261112` | KEEP_UNRECONCILED | — |
| `release/chuck-pilot-production-once-20261112` | KEEP_UNRECONCILED | — |
| `release/public-qbo-leaderboard-production-20261112` | KEEP_UNRECONCILED | — |
| `story-sdr-cluster-meetings` | KEEP_UNRECONCILED | — |
| `test/cloudflare-builds-smoke-20261116` | KEEP_UNRECONCILED | — |
| `validation/story-performance-filters-browser` | KEEP_UNRECONCILED | — |

## Other 168 archived cleanup candidates

Not in this first batch: merge date is newer than cutoff, or age is not proven by the conservative filter. Leave them for a later cleanup. The authoritative full recovery ledger is [branch-manifest.json](branch-manifest.json). See [pull-request-ledger.json](pull-request-ledger.json) for PR history.

- `architecture/stage3-code-migration-20261120`
- `backup/lynx-main-before-og-sync-20261126`
- `chuck/mis-lynx-projection-20261203`
- `docs/campaign-cloudflare-production-ledger-20261127`
- `docs/chuck-qfr-reschedule-hotfix-20261130`
- `docs/chuck-qfr-reschedule-release-20261130`
- `docs/cloudflare-v192-canonical-onboarding-release-20261127`
- `docs/direct-registry-v195-release-ledger-20261127`
- `docs/qbo-superadmin-release-20261130`
- `feat/canonical-final-admin-cutover-20261119`
- `feat/canonical-ops-stage2-20261119`
- `feat/championship-step02-otp-context-20261117`
- `feat/championship-step06-dashboard-20261117`
- `feat/championship-step08-client360-20261118`
- `feat/championship-step09-ops-control-20261118`
- `feat/championship-step10-race-control-20261118`
- `feat/coeops-separate-verification-cleaned-20261126`
- `feat/dual-role-admin-control-editing-20261116`
- `feat/enable-management-insights-live-20261112`
- `feat/general-insights-leaderboards-20261117`
- `feat/insights-general-leaderboard-pace-clients-20261117`
- `feat/lynx-insights-identity-access`
- `feat/lynx-org-wide-signin-20261120`
- `feat/lynx-otp-admin-access-20261113`
- `feat/management-insights-live-20261112`
- `feat/meeting-cancellation-20261204`
- `feat/otp-admincontrol-readonly-dashboard-20261113`
- `feat/pm-followup-history-invite-status-20261126`
- `feat/pm-sdr-atl-tl-invite-accepted-20261126`
- `feat/pm-workspace-clean-toolbar-qfr-reschedule-20261126`
- `feat/pm-workspace-grid-date-filters-original-workflows-20261126`
- `feat/public-chuck-leaderboard-20261112`
- `feat/qbo-admin-actions-dropdowns-20261120`
- `feat/sagi-calling-insights-one-page-20261112`
- `feat/sagi-live-aggregate-gateway-20261112`
- `feat/sdr-enrollment-confirmation`
- `feat/sdr-login-repair`
- `feat/sdrtl-add-sdr-join-date-20261120`
- `feat/sdrtl-private-control-center-20261120`
- `feat/sdrtl-v2-inline-atl-workspace-20261120`
- `feature/atl-delegated-followup-20261203`
- `feature/atl-evidence-actions-20261203`
- `feature/atl-shared-meetings-20261203`
- `feature/campaign-brief-content-v1-20261204`
- `feature/campaign-control-centre-20261204`
- `feature/client-centric-campaign-workspace-20261204`
- `feature/coe-dashboard-20261130`
- `feature/coe-dashboard-account-attribution-20261130`
- `feature/coe-executive-intelligence-20261130`
- `feature/coe-insights-views-20261130`
- `feature/coe-intelligence-admin-access-20261130`
- `feature/coe-intelligence-team-access-20261130`
- `feature/coe-sortable-rankings-20261130`
- `feature/coeops-pm-read-access-20261201`
- `feature/compact-og-workspace-header-20261201`
- `feature/domain-engine-named-lists-lead-level-qbo-20261116`
- `feature/g2-analytics-complete-20261203`
- `feature/integer-qbo-compatibility-20261201`
- `feature/lynx-official-browser-brand-20261130`
- `feature/lynx-story-entry-navigation-20261202`
- `feature/og2-operational-prototype-20261201`
- `feature/og2-role-workspaces-20261201`
- `feature/og3-story-prototype-20261201`
- `feature/operational-prototype-20261201`
- `feature/ops-canonical-directory-cutover-20261201`
- `feature/ops-numeric-workbook-ui-validation-20261201`
- `feature/pm-assigned-owner-filter-20261201`
- `feature/pm-meeting-assignment-20261127`
- `feature/pm-meeting-workspace-20261126`
- `feature/qbo-canonical-client-linkage-20261201`
- `feature/qbo-export-admin-overlay`
- `feature/qbo-export-selectable-columns-20261130`
- `feature/sdr-atl-qbo-export-20261204`
- `feature/story-campaign-register-20261204`
- `feature/story-compact-charts-dock-20261203`
- `feature/story-default-workspace-20261204`
- `feature/story-followup-journey-20261202`
- `feature/story-g2-production-20261203`
- `feature/story-live-workspaces-targets-20261202`
- `feature/story-two-page-experience-20261202`
- `fix/admin-control-ci-ownership-20261113`
- `fix/atl-followup-native-drawer-20261203`
- `fix/championship-identity-env-20261118`
- `fix/chuck-management-fast-hmac-login-20261112`
- `fix/chuck-management-login-diagnostic-20261112`
- `fix/coe-atl-owner-dropdown-20261120`
- `fix/coe-employee-otp-20261120`
- `fix/coeops-existing-login-role-access`
- `fix/coeops-hide-cleaned-workbook-count-20261126`
- `fix/coeops-og-test-for-separated-workbooks-20261126`
- `fix/distinct-meeting-dispositions-20261204`
- `fix/domain-engine-inline-list-otp-20261116`
- `fix/domain-engine-no-login-sir-20261116`
- `fix/domain-lists-session-gate-20261116`
- `fix/employee-login-repair-20261202`
- `fix/lynx-login-48h-idle-14d-max-20261130`
- `fix/lynx-production-issue-comment-concurrency-20261116`
- `fix/meeting-register-today-12h-20261203`
- `fix/native-story-floating-dock-20261203`
- `fix/pm-assignment-authorized-actors-20261201`
- `fix/pm-calendar-year-range-20261126`
- `fix/pm-meeting-chronological-sort-20261201`
- `fix/pm-meeting-drawer-overlay-header-20261126`
- `fix/pm-only-on-restored-og-20261126`
- `fix/pm-pin-response-id-and-action-20261126`
- `fix/pm-remove-sdr-access-20261126`
- `fix/pm-team-exclusive-workspace-navigation-20261126`
- `fix/qbo-archive-preview-lock-20261204`
- `fix/qbo-export-admin-d1-success`
- `fix/qbo-export-date-range-20261130`
- `fix/qbo-guard-v2-readiness-20261120`
- `fix/qbo-superadmin-schema-20261130`
- `fix/qbo-two-table-admin-preview-20261123`
- `fix/sagi-diagnostic-error-code-20261112`
- `fix/sdrtl-atl-sort-persistence-20261120`
- `fix/sdrtl-owner-picker-expired-otp-20261121`
- `fix/story-meeting-ci-regressions-20261203`
- `fix/story-real-plotted-graphs-20261203`
- `guard/lynx-pm-release-integrity-20261127`
- `karan/campaign-pm-portfolio-access-20261207`
- `karan/client-team-wide-integration-20261207`
- `karan/coe-campaign-workspace-20261208`
- `karan/lynx-adaptive-registers-20261204`
- `karan/lynx-campaign-execution-20261204`
- `karan/lynx-campaign-studio-20261207`
- `karan/lynx-client-intelligence-canvas-20261207`
- `karan/lynx-fullwidth-pm-registers-20261205`
- `karan/lynx-progressive-clients-20261204`
- `karan/lynx-unified-layout-20261204`
- `karan/resizable-canvases-20261207`
- `ops/lynx-superadmin-d1-readiness-20261116`
- `ops-campaign-launcher-foundation-20261127`
- `ops-central-onboarding-auto-enroll-20261127`
- `ops-retire-workspace-clients-20261127`
- `policy/admin-business-edit-20261119`
- `release/championship-identity-readonly-20261118`
- `release/lynx-otp-owner-command-20261113`
- `release/owner-only-admin-apply-20261120`
- `release/super-admin-lite-20261119`
- `security/humayun-lynx-superadmin-20261204`
- `security/ops-close-public-20261119`
- `security/owner-only-superadmin-20261120`
- `story-account-intelligence-launcher`
- `story-account-performance-filters`
- `story-atl-scoped-qbo-controls`
- `story-navigation-clean-vector`
- `story-owner-sdrtl-live-management`
- `story-pm-client-portfolio`
- `story-pm-executive-scope`
- `story-pm-native-actions-compact-filters`
- `story-sdr-cluster-meetings-v2`
- `story-sdr-management-editable-grid`
- `story-sdr-management-owner-preview`
- `ui/lynx-og-preview`
- `ui/lynx-og-stage-1`
- `ui/lynx-og-stage-2`
- `ui/lynx-og-stage-3`
- `ui/lynx-og-stage-4`
- `ui/og-accent-velvet-logo`
- `ui/og-motion-hub-no-preview`
- `ui/og-takeover-stage-3a`
- `ui/og-takeover-stage-3b`
- `ui/og-takeover-stage-3c`
- `ui/og-takeover-step-1`
- `ui/og-takeover-step-2-1`
- `ui/og-takeover-step-2-2`
- `ui/og-takeover-step-2-3`
- `ui/og-takeover-step-2`

## Recovery

Use the exact branch head in the manifest: fetch the archive branch, then create a branch at the original SHA. Do not merge the archive into main. Do not delete the archive. If any head SHA has changed, do not delete that branch until re-audited and newly anchored.
