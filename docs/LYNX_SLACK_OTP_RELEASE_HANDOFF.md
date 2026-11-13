# LYNX / CHUCK Slack OTP Login — Staged Security Handoff

## User journey
1. Open LYNX. On the starting page, select **your verified employee name** from a searchable employee selector. This choice is **not authentication**.
2. LYNX loads the employee's *server-side* Slack Member ID from `lynx_otp_identities`, issues an 8-digit challenge, and sends the code through the existing CHUCK Slack bot (private service binding, authenticated shared token).
3. Only the Slack member who receives the DM can supply the code. A successful attempt creates an HttpOnly Secure SameSite=Lax LYNX cookie.
4. Each real foreground user interaction can renew the 12-hour idle timeout, with a separate 7-day absolute cap. Logout invalidates the D1 session and clears the cookie.

## Architecture and trust
- `lynx` Worker: `src/integrations/lynx-otp/gateway.ts`, frontend `src/features/lynx-otp/login.tsx`.
- Existing `injcoedb`: migration `migrations/lynx-otp-001.sql` creates an OFF-by-default employee allowlist and limited OTP/session tables. No contact/call record tables are changed.
- Existing `chuck-automation`: private delivery `POST /internal/lynx-otp/deliver` authenticated by `LYNX_OTP_DISPATCH_TOKEN`; only CHUCK holds the Slack bot token. No browser or LYNX endpoint receives Slack bot credentials.
- Auth is identity-only. The selected name/role is never trusted as authority. Roles must be derived from verified D1 rows and enforced **again** in each data API.

## Code/OTP and session policy
- Eight decimal digits, CSPRNG generated, 5-minute validity, one active challenge per employee, 5 attempts, consumes on success.
- One code per 60 seconds per employee, maximum 5 deliveries in one hour; Cloudflare per-IP rate limiter limits aggregate request spikes.
- Only keyed HMAC digest of OTP is stored, not plaintext or raw code logs. Challenge ID is an opaque random public token.
- Session browser token is 256 random bits, stored only as SHA-256 hash in D1, revoked server side on logout or employee deactivation.
- 12 hours without foreground activity means expired. A 7-day absolute maximum requires a new OTP even if still active.
- Server-side Origin checks and HttpOnly Secure SameSite cookies protect against common browser CSRF and token disclosure.

## Production readiness as of 2026-11-13

Completed: three Cloudflare secret bindings, existing CHUCK Slack DM Worker deployment, isolated OTP D1 migration, and verified 30-person roster (25 SDR, four ATL, one TL). CHUCK's guarded OTP dispatch activation was separately merged in PR #139. LYNX source parity audit and the OTP contract/build passed, and local browser integration passed. The production feature flag is now staged as true in this branch, **but this document is not proof of a successful LYNX deployment**.

Scope: OTP currently gates the SDR workspace and Insights routes. SIR, Operations and Admin Control retain their existing separate access controls. A verified OTP session establishes identity only; existing CHUCK QBO and SAGI data APIs have not yet been upgraded to enforce the OTP identity's row-level role permissions. Personal SDR metrics remain a follow-on implementation and must not be represented as live merely because login succeeds.

## Setup blockers before enabling
1. **Review roster accuracy.** Verify active `org_people`, `sdr_reporting_mapping` and relevant ATL/TL identities; seed each allowed employee with unique `public_id` (opaque UUID), exact Slack `U...` member ID, role (`sdr`, `atl`, `tl`), display name, verified_by and verified_at_utc. Do not guess from a display-name match. Ensure departing employees are deactivated.
2. **Apply D1 migration** to remote `injcoedb` from `migrations/lynx-otp-001.sql`. The migration makes no one eligible; seed only reviewed users with `active=1`.
3. Generate **two** random independent >=32-byte secrets in a private administrator environment. Provision `LYNX_OTP_HASH_SECRET` to `lynx` only; provision the identical `LYNX_OTP_DISPATCH_TOKEN` value to `lynx` and `chuck-automation` (two Cloudflare secret bindings). Never commit or message the values. CHUCK already uses `SLACK_BOT_TOKEN`.
4. After code review/CI, deploy CHUCK PR #138 and LYNX PR #66 with `LYNX_OTP_DISPATCH_ENABLED=false`, `LYNX_SLACK_OTP_ENABLED=false`.
5. Verify CHUCK's existing bot has `chat:write` and `im:write` authorization to DM allowlisted staff. Enable private CHUCK delivery only for a controlled pilot.
6. Verify D1 mappings and the first code delivery using a single authorized tester's CHUCK DM. Confirm wrong, expired, replayed and brute-force OTPs are rejected; check session timeout, logout and admin revocation.
7. **Mandatory authorization gate before broad enablement:** Existing CHUCK Insights (password admin/ATL) and SAGI aggregate APIs do not automatically trust or enforce this new LYNX OTP session. Implement server-side role- and row-level access: SDR exact email/Slack mapping; ATL own team; TL assigned ATL teams; management separately authorized. Block cross-user / cross-client record enumeration. The public SAGI aggregate reader must be evaluated for access restrictions.
8. Only after these checks, set `LYNX_SLACK_OTP_ENABLED=true`. Do not enable Admin Control *writes* from OTP identity alone: use step-up authentication and audit policies.

## Pilot verification SQL (counts only)
```sql
SELECT role,COUNT(*) AS verified_active FROM lynx_otp_identities WHERE active=1 GROUP BY role;

SELECT COUNT(*) AS outstanding_codes FROM lynx_otp_challenges WHERE consumed_ms IS NULL AND expires_ms > (unixepoch()*1000);

SELECT COUNT(*) AS active_sessions FROM lynx_otp_sessions WHERE revoked_ms IS NULL AND idle_expires_ms > (unixepoch()*1000) AND absolute_expires_ms > (unixepoch()*1000);
```

## Boundary caveats
- The employee selector publicly lists active employees' display names. Review whether this directory exposure is approved, or gate the initial page behind Cloudflare Access prior to enabling.
- Slack DM is account-possession proof, not a second factor; compromise of someone's Slack account defeats this login channel.
- The frontend session gate does not replace backend authorization. A person can bypass React and call APIs directly; each private API must validate their session and row scope.
- Production availability must be confirmed by a live HTTP status probe and first real CHUCK DM OTP login. The enabled feature flag in a branch does not establish deployment.
