/** One-identity application-level Super Admin allowlist.
 * Never expand this list from UI input, environment variables or display names.
 * The D1 owner-only triggers and authenticated OTP grants are independent checks.
 */
export const SUPER_ADMIN_OWNER_SLACK_ID='U0AVDCE4CNB'
export const APPROVED_SUPER_ADMIN_SLACK_IDS=Object.freeze([SUPER_ADMIN_OWNER_SLACK_ID])
export const isApprovedSuperAdminSlackIdentity=(id:unknown):boolean=>
 typeof id==='string'&&id===SUPER_ADMIN_OWNER_SLACK_ID
