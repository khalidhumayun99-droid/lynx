-- CHUCK / LYNX organization-wide employee OTP enrollment, 2026-11-20.
-- Authorized by account owner in this project chat. The 13 exact Slack IDs
-- below were individually found in the connected InsideJob Slack workspace.
-- This enables individual Slack DM OTP LOGIN ONLY, not authenticated access
-- to any dashboard, role privileges, LYNX Admin, or management read-all.
-- Existing employees with OTP identities are never overwritten.
-- Source CHUCK org_people is authoritative for operational role and active status.
-- No impersonation of an authenticated owner OTP session is asserted.
-- This migration is idempotent and does not alter business records.
CREATE TABLE IF NOT EXISTS lynx_otp_provisioning_events_v1 (
 event_id TEXT PRIMARY KEY NOT NULL,
 user_id INTEGER NOT NULL REFERENCES user_registry(user_id),
 slack_member_id TEXT NOT NULL,
 event_type TEXT NOT NULL CHECK(event_type='LYNX_OTP_ENROLLED'),
 authorization_source TEXT NOT NULL CHECK(authorization_source='OWNER_PROJECT_CHAT_20261120'),
 verification_source TEXT NOT NULL CHECK(verification_source='CONNECTED_SLACK_PROFILE_EXACT_ID'),
 access_scope TEXT NOT NULL CHECK(access_scope='OTP_LOGIN_ONLY_NO_NEW_GRANTS'),
 recorded_at_utc TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS trg_lynx_otp_provision_event_no_update
BEFORE UPDATE ON lynx_otp_provisioning_events_v1
BEGIN SELECT RAISE(ABORT, 'LYNX OTP provisioning audit immutable'); END;
CREATE TRIGGER IF NOT EXISTS trg_lynx_otp_provision_event_no_delete
BEFORE DELETE ON lynx_otp_provisioning_events_v1
BEGIN SELECT RAISE(ABORT, 'LYNX OTP provisioning audit immutable'); END;

-- Compatible with the pre-existing OTP CHECK constraint. For COE/APM/PM,
-- 'management' is *storage only*: the LYNX Worker resolves the actual role
-- from active org_people and never inherits external management privileges.
INSERT INTO lynx_otp_identities (
 public_id,slack_member_id,display_name,role,sdr_email,atl_name,tl_name,
 active,verified_by,verified_at_utc,updated_at_utc
)
SELECT 'emp_'||lower(hex(randomblob(16))),p.member_id,p.name,
 CASE p.role WHEN 'SDR' THEN 'sdr' WHEN 'ATL' THEN 'atl' WHEN 'TL' THEN 'tl' ELSE 'management' END,
 NULL,NULL,NULL,1,
 'CONNECTED_SLACK_PROFILE_EXACT_ID_CHUCK_ORG_20261120',
 strftime('%Y-%m-%dT%H:%M:%fZ','now'),
 strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM org_people p
JOIN user_registry u ON u.slack_member_id=p.member_id
WHERE p.active=1 AND u.operational_active=1
AND p.role IN ('SDR','ATL','TL','COE','COE_ATL','COE_TL','APM','PM')
AND p.member_id IN ('U0BH0RG8DHU', 'U0BGMESAXGF', 'U0BGWJ5E9V1', 'U0BH0RF89T8', 'U0BGWJ4LFBM', 'U0BH6H9DLSY', 'U0C3YUUQX6V', 'U0C3Z0YKN0Z', 'U0B0C42PL8N', 'U0B0APBEMNZ', 'U0BFWF3T0H5', 'U0B07Q1JREX', 'U0C3ZASSW81')
AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities i WHERE i.slack_member_id=p.member_id);

-- Evidence for each exact new identity: no forged Slack-authenticated actor.
INSERT OR IGNORE INTO lynx_otp_provisioning_events_v1 (
 event_id,user_id,slack_member_id,event_type,
 authorization_source,verification_source,access_scope,recorded_at_utc
)
SELECT 'LYNX-ORG-20261120-'||p.member_id,u.user_id,p.member_id,
 'LYNX_OTP_ENROLLED','OWNER_PROJECT_CHAT_20261120',
 'CONNECTED_SLACK_PROFILE_EXACT_ID','OTP_LOGIN_ONLY_NO_NEW_GRANTS',
 i.verified_at_utc
FROM org_people p
JOIN user_registry u ON u.slack_member_id=p.member_id
JOIN lynx_otp_identities i ON i.slack_member_id=p.member_id
WHERE p.active=1 AND u.operational_active=1
AND p.member_id IN ('U0BH0RG8DHU', 'U0BGMESAXGF', 'U0BGWJ5E9V1', 'U0BH0RF89T8', 'U0BGWJ4LFBM', 'U0BH6H9DLSY', 'U0C3YUUQX6V', 'U0C3Z0YKN0Z', 'U0B0C42PL8N', 'U0B0APBEMNZ', 'U0BFWF3T0H5', 'U0B07Q1JREX', 'U0C3ZASSW81')
AND i.verified_by='CONNECTED_SLACK_PROFILE_EXACT_ID_CHUCK_ORG_20261120';

-- DO NOT insert into lynx_otp_access_grants, lynx_admin_full_grants,
-- lynx_management_read_grants, lynx_qbo_record_grants, or OTP sessions.
