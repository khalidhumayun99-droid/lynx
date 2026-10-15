/**
 * Anonymous, read-only client knowledge browser adapter.
 * No identity, login cookie, conversation ID, confirmation token or D1 write.
 * Only the Worker decides which tenant IDs and PUBLIC answers are allowed.
 */
export type PublicPilotStatus = {enabled:boolean;clients:string[]}
export type PublicPilotAnswer =
  | {status:'ANSWERED';text:string;clientName:string;version:number;verifiedAt:string}
  | {status:'NO_APPROVED_ANSWER';message:string}
  | {status:'UNAVAILABLE';message:string}

const CLIENT_ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/
const PUBLIC_FAIL='Public client knowledge is temporarily unavailable.'
const PUBLIC_MISSING='No publicly approved answer is available for this question.'

export async function publicPilotStatus(fetcher:typeof fetch=fetch):Promise<PublicPilotStatus>{
  try {
    const response=await fetcher('/api/cqi/public/status',{
      method:'GET',credentials:'omit',redirect:'error',cache:'no-store',
      headers:{accept:'application/json'}
    })
    if(!response.ok)return {enabled:false,clients:[]}
    const data=await response.json() as {status?:unknown;clients?:unknown}
    if(data?.status!=='ACTIVE'||!Array.isArray(data.clients) ||
      data.clients.length<1||data.clients.length>10||
      data.clients.some(x=>typeof x!=='string'||!CLIENT_ID.test(x)))
      return {enabled:false,clients:[]}
    const clients=data.clients as string[]
    if(new Set(clients).size!==clients.length)return {enabled:false,clients:[]}
    return {enabled:true,clients}
  } catch {
    return {enabled:false,clients:[]}
  }
}

export async function askPublicClientQuestion(
  input:{clientId:string;question:string},
  fetcher:typeof fetch=fetch
):Promise<PublicPilotAnswer>{
  if(!CLIENT_ID.test(input.clientId)||!input.question.trim()||
    input.question.length>600)
    return {status:'UNAVAILABLE',message:PUBLIC_FAIL}
  try{
    const response=await fetcher('/api/cqi/public/answer',{
      method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
      referrerPolicy:'no-referrer',
      headers:{'content-type':'application/json'},
      body:JSON.stringify({client_id:input.clientId,question:input.question})
    })
    if(response.status===429)return {
      status:'UNAVAILABLE',
      message:'Public question limit reached. Please try again in a minute.'
    }
    if(!response.ok)return {status:'UNAVAILABLE',message:PUBLIC_FAIL}
    const data=await response.json() as Record<string,unknown>
    if(!data||typeof data!=='object'||Array.isArray(data))
      return {status:'UNAVAILABLE',message:PUBLIC_FAIL}
    if(data.status==='NO_APPROVED_ANSWER')
      return {status:'NO_APPROVED_ANSWER',message:PUBLIC_MISSING}
    if(data.status!=='ANSWERED'||data.client_id!==input.clientId||
       data.sensitivity!=='PUBLIC'||!data.answer_payload||
       typeof data.answer_payload!=='object'||Array.isArray(data.answer_payload)||
       !Number.isSafeInteger(data.approval_version)||Number(data.approval_version)<1||
       typeof data.verified_at!=='string'||
       !Number.isFinite(Date.parse(data.verified_at)))
      return {status:'UNAVAILABLE',message:PUBLIC_FAIL}
    const answer=(data.answer_payload as {text?:unknown}).text
    if(typeof answer!=='string'||!answer.trim()||answer.length>3000)
      return {status:'UNAVAILABLE',message:PUBLIC_FAIL}
    return {
      status:'ANSWERED',text:answer,
      clientName:typeof data.client_name==='string'&&data.client_name.length<=120
        ?data.client_name:input.clientId,
      version:Number(data.approval_version),
      verifiedAt:data.verified_at
    }
  }catch{
    return {status:'UNAVAILABLE',message:PUBLIC_FAIL}
  }
}
