/** Two explicitly approved LYNX Super Admin identities. Eligibility never
 * implies an active grant; the OTP gateway checks verified active identity,
 * org membership, base Admin and an independently revocable full grant.
 * Independent owner-only QBO writes, preview and department delegation remain
 * restricted to SUPER_ADMIN_OWNER_SLACK_ID.
 */
export const SUPER_ADMIN_OWNER_SLACK_ID='U0AVDCE4CNB'
export const SUPER_ADMIN_SECOND_SLACK_ID='U0BGWJ4LFBM'
export const APPROVED_SUPER_ADMIN_SLACK_IDS=Object.freeze([SUPER_ADMIN_OWNER_SLACK_ID,SUPER_ADMIN_SECOND_SLACK_ID])
export const isApprovedSuperAdminSlackIdentity=(id:unknown):boolean=>
 typeof id==='string'&&APPROVED_SUPER_ADMIN_SLACK_IDS.some(approved=>id===approved)
