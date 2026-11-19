-- LYNX-008: explicit management reader onboarding (pending release approval).
-- Only these seven individually identified Slack identities are eligible.
-- Each must still be active in Slack and NOT in org_people at execution time.
-- To revoke: UPDATE lynx_management_read_grants SET revoked_at_utc=CURRENT_TIMESTAMP
-- WHERE public_id=?; existing OTP sessions then fail closed on their next request.
-- This migration MUST follow lynx-management-viewer-007.sql.

INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT 'feea0ea3-2e84-4c73-be30-787e3f6bc7e4','U0AVCMRQCKZ','Tim Johnson','management',1,
 'management-read-access-2026-11-18',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0AVCMRQCKZ')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0AVCMRQCKZ');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-18',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0AVCMRQCKZ' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0AVCMRQCKZ')
 ON CONFLICT(public_id) DO NOTHING;

INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT 'f40aab8a-ce2e-46f0-b391-75f200d19305','U0AGE75J5RV','Manu','management',1,
 'management-read-access-2026-11-18',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0AGE75J5RV')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0AGE75J5RV');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-18',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0AGE75J5RV' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0AGE75J5RV')
 ON CONFLICT(public_id) DO NOTHING;

INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT '4b4e393b-28c1-4714-b47e-d7916e5af792','U0BH6HAE05S','Angela Rogers','management',1,
 'management-read-access-2026-11-18',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0BH6HAE05S')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0BH6HAE05S');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-18',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0BH6HAE05S' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0BH6HAE05S')
 ON CONFLICT(public_id) DO NOTHING;

INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT 'f01f47a8-be3b-4081-b886-93070158ad50','U0B18E19L7J','Jithin','management',1,
 'management-read-access-2026-11-18',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0B18E19L7J')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0B18E19L7J');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-18',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0B18E19L7J' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0B18E19L7J')
 ON CONFLICT(public_id) DO NOTHING;

INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT 'd130d2ec-09dc-4caa-94bd-2b436922126a','U0CBATKKWSU','Patricio','management',1,
 'management-read-access-2026-11-18',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0CBATKKWSU')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0CBATKKWSU');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-18',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0CBATKKWSU' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0CBATKKWSU')
 ON CONFLICT(public_id) DO NOTHING;

INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT '331dadb6-fd2e-498b-9621-8e100c7dcbeb','U0BPEPTK2P3','Sergio Mondragon','management',1,
 'management-read-access-2026-11-18',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0BPEPTK2P3')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0BPEPTK2P3');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-18',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0BPEPTK2P3' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0BPEPTK2P3')
 ON CONFLICT(public_id) DO NOTHING;

-- Sourav Chandra (APAC Lead); Slack directory identity verified 2026-11-19.
-- Production release must independently reverify account status and approval.
INSERT INTO lynx_otp_identities
 (public_id,slack_member_id,display_name,role,active,verified_by,verified_at_utc)
 SELECT '531fdf1f-ed21-4205-a4d5-f18171ed57ce','U0B0T2RDK0R','Sourav Chandra','management',1,
 'management-read-access-2026-11-19',CURRENT_TIMESTAMP
 WHERE NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0B0T2RDK0R')
 AND NOT EXISTS(SELECT 1 FROM lynx_otp_identities WHERE slack_member_id='U0B0T2RDK0R');
INSERT INTO lynx_management_read_grants
 (public_id,permission,granted_by,reason,granted_at_utc)
 SELECT public_id,'lynx.read_all','management-read-access-2026-11-19',
 'Explicit management viewer; no org role or mutation access',CURRENT_TIMESTAMP
 FROM lynx_otp_identities
 WHERE slack_member_id='U0B0T2RDK0R' AND role='management' AND active=1
 AND NOT EXISTS(SELECT 1 FROM org_people WHERE member_id='U0B0T2RDK0R')
 ON CONFLICT(public_id) DO NOTHING;
