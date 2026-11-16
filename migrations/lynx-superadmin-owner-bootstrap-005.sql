-- ONE-TIME OWNER-ONLY BOOTSTRAP. NOT A GENERAL GRANT SCRIPT.
-- Execute only after 001, 002 and 004 and an explicit authenticated
-- verification that this Slack identity belongs to the requesting owner.
-- Source: CHUCK's existing sole Super Admin owner U0AVDCE4CNB.
-- The runtime and D1 triggers independently deny all other identities.
-- Does NOT switch on any production writer flag.
--
-- If the owner's verified OTP identity is missing, not active, has no
-- active lynx.admin grant or is inactive in org_people: inserts ZERO rows.
-- Preflight must check exactly one active grant after execution.
-- Never silently re-grant a revoked privilege.
INSERT INTO lynx_admin_full_grants (
 public_id,granted_by,reason,granted_at_utc,revoked_at_utc
)
SELECT i.public_id,'CHUCK_OWNER_BOOTSTRAP_V1',
 'Explicit sole Super Admin authorization for verified owner',
 strftime('%Y-%m-%dT%H:%M:%SZ','now'),NULL
FROM lynx_otp_identities i
JOIN org_people p ON p.member_id=i.slack_member_id AND p.active=1
JOIN lynx_otp_access_grants a
 ON a.public_id=i.public_id AND a.permission='lynx.admin'
 AND a.revoked_at_utc IS NULL
WHERE i.slack_member_id='U0AVDCE4CNB'
 AND i.active=1
 AND i.verified_at_utc IS NOT NULL
 AND length(trim(i.verified_by))>0
 AND NOT EXISTS(SELECT 1 FROM lynx_admin_full_grants)
LIMIT 1;
