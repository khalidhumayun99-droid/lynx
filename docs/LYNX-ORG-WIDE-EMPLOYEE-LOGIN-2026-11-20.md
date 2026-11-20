# LYNX — organization-wide employee login rollout (20 November 2026)

## Decision and separation of concerns
All active people in CHUCK `org_people` may receive a *login identity* after verifying the exact Slack workspace member ID. This is not a grant of dashboard, administration, or organization-wide data access. Those permissions remain independent and explicitly authorized. No automatic migration of future unknown identities from registry to login.

## Verified production baseline before enrollment
- Active CHUCK employees: **44**, all with numeric `user_registry` IDs.
- Existing OTP identities: **38** = 31 linked to active CHUCK employees (25 SDR, four ATL, one TL, one COE ATL) + seven separate management viewers.
- Missing active employee OTP identities: **13** = eight COE, one COE TL, one APM and three PM. All 13 exact Slack IDs were individually checked through the connected Slack profile service and found in the InsideJob workspace.
- The existing COE ATL has legacy OTP storage role `sdr`; the updated LYNX auth Worker always derives the operational role from active `org_people`, correcting the effective role without mutating source data.
- An active employee whose organizational record becomes inactive loses OTP session and future challenge eligibility. Legacy external management viewer identities remain governed by their separate `lynx_management_read_grants` rules.

## UI
- Public LYNX front page: prominent **Employee sign in with Slack OTP** card.
- `/Login`: same signed, challenge-based existing OTP login; not a new authentication provider.
- `/MyWorkspace`: authenticated personal landing with verified name and role. SDRs and ATL/TL retain links to previously available workspaces. Roles without approved dashboards see a clear workspace-pending message, not dummy business data or unauthorized dashboards.
- Existing Admin Control, QBO and Championship write feature flags remain off; Super Admin remains owner-only.

## D1 compatibility
Existing `lynx_otp_identities.role` CHECK only permits `sdr, atl, tl, management`. The 13 newly enrolled non-SDR employees use `management` strictly as *storage compatibility*; the session, challenge, verification and roster queries compute real active `org_people.role` and explicitly reject organizational deactivation. They do **not** inherit the separate external management viewer read-all grant.

## Provisioning / rollback
- Migration: `migrations/lynx-org-wide-employee-otp-20261120.sql`.
- Idempotently creates only the 13 Slack-verified, active registry+org identity mappings, with random public login IDs.
- Writes only `lynx_otp_identities` and a new append-only, immutable `lynx_otp_provisioning_events_v1` record for each new enrollment.
- The audit source explicitly records owner chat authorization; it does not falsely assert a freshly authenticated owner OTP session.
- No entries into `lynx_otp_access_grants`, `lynx_admin_full_grants`, `lynx_management_read_grants`, `lynx_qbo_record_grants`, or `lynx_otp_sessions`.
- Undo an individual login by revoking its OTP identity and session through approved employee deactivation; never delete the immutable audit.
- A version rollback reverts application logic, but **does not revert D1 data**; coordinate any rollback with the login record safely.

## Regression acceptance
- Original SDR/ATL/TL and external read-only management logins unchanged.
- New COE login obtains its own Slack OTP and a session with effective role `coe`, not `management`.
- The COE ATL previously stored as `sdr` resolves to `coe_atl` and has no SDR/Championship role privileges.
- A disabled employee cannot request OTP or use a previously issued session.
- Employees without approved dashboards can login and view the personal landing without any accidental authorizations.
- No impersonation, Admin or Super Admin grants, dashboard un-gating, or QBO modifications.
- Production acceptance requires at least one real employee to enter the Slack-delivered code. Never collect the OTP in chat.

## Isolated D1 QA
The production migration was applied twice to a synthetic fixture in an isolated D1 database. It inserted only the one qualified missing employee, preserved an existing record, excluded inactive and unapproved identities, produced one audit event, and rejected updates/deletes of the event. `PRAGMA foreign_key_check` returned zero violations. 
