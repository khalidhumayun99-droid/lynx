-- LYNX-007: first-class management OTP identity and explicit read-only overlay.
-- IMPORTANT: Apply only to a verified backup of injcoedb. Run ALL statements
-- in one D1 batch/transaction (deferred FK check until commit). Do not split
-- into separate autocommit calls. Requires migrations 001, 002 and 003.
-- No login is activated and no privileges are granted by this migration.
PRAGMA defer_foreign_keys=ON;
CREATE TABLE __lynx007_identity_backup AS SELECT * FROM lynx_otp_identities;
CREATE TABLE __lynx007_challenge_backup AS SELECT * FROM lynx_otp_challenges;
CREATE TABLE __lynx007_session_backup AS SELECT * FROM lynx_otp_sessions;
CREATE TABLE __lynx007_access_backup AS SELECT * FROM lynx_otp_access_grants;
CREATE TABLE __lynx007_qbo_backup AS SELECT * FROM lynx_qbo_record_grants;

DROP TABLE lynx_qbo_record_grants;
DROP TABLE lynx_otp_access_grants;
DROP TABLE lynx_otp_sessions;
DROP TABLE lynx_otp_challenges;
DROP TABLE lynx_otp_identities;

CREATE TABLE lynx_otp_identities (
 public_id TEXT PRIMARY KEY NOT NULL,
 slack_member_id TEXT NOT NULL UNIQUE,
 display_name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('sdr','atl','tl','management')),
 sdr_email TEXT,
 atl_name TEXT,
 tl_name TEXT,
 active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
 verified_by TEXT NOT NULL,
 verified_at_utc TEXT NOT NULL,
 updated_at_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_lynx_otp_active_names ON lynx_otp_identities(active,display_name);
INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,sdr_email,atl_name,tl_name,active,verified_by,verified_at_utc,updated_at_utc)
 SELECT public_id,slack_member_id,display_name,role,sdr_email,atl_name,tl_name,active,verified_by,verified_at_utc,updated_at_utc
 FROM __lynx007_identity_backup;

CREATE TABLE lynx_otp_challenges (
 challenge_id TEXT PRIMARY KEY NOT NULL,
 public_id TEXT NOT NULL,
 code_mac TEXT NOT NULL,
 issued_ms INTEGER NOT NULL,
 expires_ms INTEGER NOT NULL,
 attempts_left INTEGER NOT NULL DEFAULT 5,
 consumed_ms INTEGER,
 FOREIGN KEY(public_id) REFERENCES lynx_otp_identities(public_id)
);
CREATE UNIQUE INDEX idx_lynx_otp_one_live_challenge ON lynx_otp_challenges(public_id) WHERE consumed_ms IS NULL;
CREATE INDEX idx_lynx_otp_attempts ON lynx_otp_challenges(public_id,issued_ms);
INSERT INTO lynx_otp_challenges
 (challenge_id,public_id,code_mac,issued_ms,expires_ms,attempts_left,consumed_ms)
 SELECT challenge_id,public_id,code_mac,issued_ms,expires_ms,attempts_left,consumed_ms
 FROM __lynx007_challenge_backup;

CREATE TABLE lynx_otp_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 public_id TEXT NOT NULL,
 created_ms INTEGER NOT NULL,
 last_active_ms INTEGER NOT NULL,
 idle_expires_ms INTEGER NOT NULL,
 absolute_expires_ms INTEGER NOT NULL,
 revoked_ms INTEGER,
 FOREIGN KEY(public_id) REFERENCES lynx_otp_identities(public_id)
);
CREATE INDEX idx_lynx_otp_session_employee ON lynx_otp_sessions(public_id);
CREATE INDEX idx_lynx_otp_session_expiry ON lynx_otp_sessions(idle_expires_ms,absolute_expires_ms);
INSERT INTO lynx_otp_sessions
 (token_hash,public_id,created_ms,last_active_ms,idle_expires_ms,absolute_expires_ms,revoked_ms)
 SELECT token_hash,public_id,created_ms,last_active_ms,idle_expires_ms,absolute_expires_ms,revoked_ms
 FROM __lynx007_session_backup;

CREATE TABLE lynx_otp_access_grants (
 public_id TEXT NOT NULL,
 permission TEXT NOT NULL CHECK(permission IN ('lynx.admin')),
 granted_by TEXT NOT NULL,
 reason TEXT NOT NULL,
 granted_at_utc TEXT NOT NULL,
 revoked_at_utc TEXT,
 PRIMARY KEY(public_id,permission),
 FOREIGN KEY(public_id) REFERENCES lynx_otp_identities(public_id)
);
CREATE INDEX idx_lynx_otp_grants_active ON lynx_otp_access_grants(permission,revoked_at_utc);
INSERT INTO lynx_otp_access_grants
 (public_id,permission,granted_by,reason,granted_at_utc,revoked_at_utc)
 SELECT public_id,permission,granted_by,reason,granted_at_utc,revoked_at_utc
 FROM __lynx007_access_backup;

CREATE TABLE lynx_qbo_record_grants (
 public_id TEXT NOT NULL,
 permission TEXT NOT NULL CHECK(permission IN
   ('qbo.records.read','qbo.records.edit','qbo.records.delete')),
 granted_by TEXT NOT NULL,
 reason TEXT NOT NULL,
 granted_at_utc TEXT NOT NULL,
 revoked_at_utc TEXT,
 PRIMARY KEY(public_id, permission),
 FOREIGN KEY(public_id) REFERENCES lynx_otp_identities(public_id)
);
CREATE INDEX idx_lynx_qbo_grants_active ON lynx_qbo_record_grants(permission,revoked_at_utc);
INSERT INTO lynx_qbo_record_grants
 (public_id,permission,granted_by,reason,granted_at_utc,revoked_at_utc)
 SELECT public_id,permission,granted_by,reason,granted_at_utc,revoked_at_utc
 FROM __lynx007_qbo_backup;

CREATE TABLE lynx_management_read_grants (
 public_id TEXT PRIMARY KEY NOT NULL,
 permission TEXT NOT NULL DEFAULT 'lynx.read_all'
   CHECK(permission='lynx.read_all'),
 granted_by TEXT NOT NULL,
 reason TEXT NOT NULL,
 granted_at_utc TEXT NOT NULL,
 revoked_at_utc TEXT,
 FOREIGN KEY(public_id) REFERENCES lynx_otp_identities(public_id)
);
CREATE INDEX idx_lynx_management_read_active ON lynx_management_read_grants(revoked_at_utc);

DROP TABLE __lynx007_qbo_backup;
DROP TABLE __lynx007_access_backup;
DROP TABLE __lynx007_session_backup;
DROP TABLE __lynx007_challenge_backup;
DROP TABLE __lynx007_identity_backup;
PRAGMA foreign_key_check;
