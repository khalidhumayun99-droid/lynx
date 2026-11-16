-- Independent, revocable full administrator capability in existing injcoedb.
-- Never infer this permission from an employee role or the read-only lynx.admin grant.
-- Provision only for an explicitly approved and verified identity outside the browser.
CREATE TABLE IF NOT EXISTS lynx_admin_full_grants (
 public_id TEXT PRIMARY KEY,
 granted_by TEXT NOT NULL,
 reason TEXT NOT NULL,
 granted_at_utc TEXT NOT NULL,
 revoked_at_utc TEXT,
 FOREIGN KEY(public_id) REFERENCES lynx_otp_identities(public_id)
);
CREATE INDEX IF NOT EXISTS idx_lynx_admin_full_active
 ON lynx_admin_full_grants(revoked_at_utc);

-- Exactly one active Super Admin. Never infer this app permission from job title.
CREATE UNIQUE INDEX IF NOT EXISTS idx_lynx_admin_full_single_active
 ON lynx_admin_full_grants ((1)) WHERE revoked_at_utc IS NULL;

-- Even a direct accidental grant cannot authorize another employee.
-- The Slack member ID below is the verified CHUCK owner, not a display name.
CREATE TRIGGER IF NOT EXISTS trg_lynx_admin_full_owner_insert
 BEFORE INSERT ON lynx_admin_full_grants
 WHEN NEW.revoked_at_utc IS NULL AND NOT EXISTS (
  SELECT 1 FROM lynx_otp_identities i
  JOIN org_people p ON p.member_id=i.slack_member_id AND p.active=1
  JOIN lynx_otp_access_grants a
    ON a.public_id=i.public_id AND a.permission='lynx.admin'
    AND a.revoked_at_utc IS NULL
  WHERE i.public_id=NEW.public_id AND i.slack_member_id='U0AVDCE4CNB'
    AND i.active=1 AND i.verified_at_utc IS NOT NULL
    AND length(trim(i.verified_by))>0
 )
 BEGIN
  SELECT RAISE(ABORT,'Super Admin grant is reserved for the verified owner');
 END;

CREATE TRIGGER IF NOT EXISTS trg_lynx_admin_full_owner_update
 BEFORE UPDATE OF public_id, revoked_at_utc ON lynx_admin_full_grants
 WHEN NEW.revoked_at_utc IS NULL AND NOT EXISTS (
  SELECT 1 FROM lynx_otp_identities i
  JOIN org_people p ON p.member_id=i.slack_member_id AND p.active=1
  JOIN lynx_otp_access_grants a
    ON a.public_id=i.public_id AND a.permission='lynx.admin'
    AND a.revoked_at_utc IS NULL
  WHERE i.public_id=NEW.public_id AND i.slack_member_id='U0AVDCE4CNB'
    AND i.active=1 AND i.verified_at_utc IS NOT NULL
    AND length(trim(i.verified_by))>0
 )
 BEGIN
  SELECT RAISE(ABORT,'Super Admin may not be reassigned');
 END;
