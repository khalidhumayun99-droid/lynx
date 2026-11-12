/** Public-safe text for server responses. Never echo passwords or cookies. */
export function loginFailureMessage(status:number):string{
 if(status===401)return 'The live server rejected this workspace code. Codes are case-sensitive; check capital letters and remove extra spaces.'
 if(status===403)return 'The login request was blocked by browser-origin security checks. Open LYNX directly in a normal browser tab and retry.'
 if(status===429)return 'Too many sign-in attempts. Wait at least one minute before trying again.'
 if(status===503)return 'CHUCK Management sign-in is temporarily unavailable. No fictional data has been substituted.'
 if(status===404)return 'This LYNX address does not have live CHUCK Management sign-in enabled.'
 if(status===400)return 'The login request was malformed. Reload the page and retry.'
 return 'CHUCK Management sign-in failed (HTTP '+String(status)+'). No private data has been opened.'
}
export function acceptedButSessionMissingMessage(status:number):string{
 return 'The code was accepted, but your browser did not retain the secure session (HTTP '+String(status)+'). Open LYNX directly, enable first-party cookies, and try again.'
}
