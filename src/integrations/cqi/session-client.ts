/** Client-visible state only; never grants authorization or shares tokens. */
export type SdrSessionState = 'local' | 'login_required' | 'authenticated'

export async function checkSdrSession(
  fetcher:typeof fetch=fetch
):Promise<SdrSessionState>{
  try {
    // Manually stop Access login redirects; do not consume a cross-origin login
    // page as a trusted JSON authentication response.
    const response=await fetcher('/api/cqi/session',{
      method:'GET',
      credentials:'same-origin',
      headers:{accept:'application/json'},
      redirect:'manual',
      cache:'no-store',
    })
    if(response.status===404)return 'local'
    if(response.status!==200)return 'login_required'
    const raw=await response.json() as unknown
    if(raw && typeof raw==='object' && !Array.isArray(raw) &&
      (raw as {status?:unknown}).status==='AUTHENTICATED'){
      return 'authenticated'
    }
    return 'login_required'
  } catch {
    // A redirected Access challenge and an unavailable network both fail
    // closed; never enable real Q&A on an uncertain browser state.
    return 'login_required'
  }
}
