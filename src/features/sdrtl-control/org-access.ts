/**
 * Surface the existing fresh-OTP administration policy to SDRTL users.
 * This is presentation-only: the OTP-bound gateway enforces the 10-minute
 * window, signed preview, scoped permissions and immutable audit.
 */
export type OrgWriteCapabilities = {
 canApply:boolean
 writeFlagEnabled:boolean
 requiresFreshOtp:boolean
 reason:string
}
export function organizationWriteMessage(caps:OrgWriteCapabilities|null,error=''):string|null{
 if(error)return 'Ownership controls could not be loaded: '+error+'. Refresh the page after checking your session.'
 if(!caps||caps.canApply)return null
 if(caps.writeFlagEnabled&&caps.requiresFreshOtp)
  return 'ATL and SDR ownership changes require a fresh Slack OTP sign-in (within 10 minutes). Log out, sign in again with Slack OTP, then reopen the SDR TL Control Center.'
 return caps.reason||'ATL and SDR ownership changes are unavailable for this session.'
}
