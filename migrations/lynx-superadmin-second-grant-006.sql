-- LYNX Super Admin: change historical one-owner restriction to exactly two
-- individually verified and revocable Slack member identities.
-- Run after lynx-admin-full-004.sql and lynx-superadmin-owner-bootstrap-005.sql.
-- No account is created, no OTP identity is forged, and NO production write
-- flag or Cloudflare build setting is changed by this migration.
-- Authorization source: Slack ID U0AVDCE4CNB and U0BGWJ4LFBM only.
DROP TRIGGER IF EXISTS trg_lynx_admin_full_owner_insert;
DROP TRIGGER IF EXISTS trg_lynx_admin_full_owner_update;
DROP INDEX IF EXISTS idx_lynx_admin_full_single_active;

-- Scope the enforceable full-admin grant to the two approved identities,
-- whose OTP record, CHUCK employee and ordinary admin grant must be active.
CREATE TRIGGER IF NOT EXISTS trg_lynx_superadmin_two_person_insert
 BEFORE INSERT ON lynx_admin_full_grants
 WHEN NEW.revoked_at_utc IS NULL AND NOT EXISTS (
  SELECT 1 FROM lynx_otp_identities i
  JOIN org_people p ON p.member_id=i.slack_member_id AND p.active=1
  JOIN lynx_otp_access_grants a ON a.public_id=i.public_id
   AND a.permission='lynx.admin' AND a.revoked_at_utc IS NULL
  WHERE i.public_id=NEW.public_id
   AND i.slack_member_id IN ('U0AVDCE4CNB','U0BGWJ4LFBM')
   AND i.active=1 AND i.verified_at_utc IS NOT NULL
   AND length(trim(i.verified_by))>0
 ) BEGIN
  SELECT RAISE(ABORT,'Only two approved, verified Super Admin identities may hold a grant');
 END;
CREATE TRIGGER IF NOT EXISTS trg_lynx_superadmin_two_person_update
 BEFORE UPDATE OF public_id, revoked_at_utc ON lynx_admin_full_grants
 WHEN NEW.revoked_at_utc IS NULL AND NOT EXISTS (
  SELECT 1 FROM lynx_otp_identities i
  JOIN org_people p ON p.member_id=i.slack_member_id AND p.active=1
  JOIN lynx_otp_access_grants a ON a.public_id=i.public_id
   AND a.permission='lynx.admin' AND a.revoked_at_utc IS NULL
  WHERE i.public_id=NEW.public_id
   AND i.slack_member_id IN ('U0AVDCE4CNB','U0BGWJ4LFBM')
   AND i.active=1 AND i.verified_at_utc IS NOT NULL
   AND length(trim(i.verified_by))>0
 ) BEGIN
  SELECT RAISE(ABORT,'Super Admin grant cannot be reassigned to an unauthorized identity');
 END;

-- Conditionally add Humayun only if this *exact* Slack identity is already
-- present, active and independently verified in LYNX, is active in CHUCK,
-- and already has a separate non-revoked lynx.admin grant.
-- This never reinstates a revoked full grant; it will insert zero rows if
-- employee onboarding/OTP verification or underlying grant is incomplete.
INSERT INTO lynx_admin_full_grants
 (public_id,granted_by,reason,granted_at_utc,revoked_at_utc)
SELECT i.public_id,'SUPERADMIN_SECOND_OPERATOR_2026_11_16',
 'Explicit user-approved second Super Admin: verified Humayun Slack identity',
 strftime('%Y-%m-%dT%H:%M:%SZ','now'),NULL
FROM lynx_otp_identities i
JOIN org_people p ON p.member_id=i.slack_member_id AND p.active=1
JOIN lynx_otp_access_grants a ON a.public_id=i.public_id
 AND a.permission='lynx.admin' AND a.revoked_at_utc IS NULL
WHERE i.slack_member_id='U0BGWJ4LFBM'
 AND i.active=1 AND i.verified_at_utc IS NOT NULL
 AND length(trim(i.verified_by))>0
 AND NOT EXISTS (
  SELECT 1 FROM lynx_admin_full_grants x WHERE x.public_id=i.public_id
 )
LIMIT 1;
