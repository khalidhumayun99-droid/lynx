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
