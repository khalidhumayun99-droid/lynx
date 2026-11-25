/**
 * Signed three-minute intent for CHUCK-admin field edits and role changes.
 * Ticket is bound to the server-verified OTP employee and active cookie.
 * Browser submits ONLY the ticket and explicit confirmation at commit.
 */
export type FullInput={
 kind:'account.create'|'account.update'|'person.create'|'person.update'|'person.access'|'person.login.repair'|'person.insights.access'
 key:string
 expectedUpdatedAt:string|null
 patch:Record<string,unknown>
 reason:string
}
type Context={publicId:string;sessionHash:string}
type Ticket={v:1;sub:string;sid:string;requestId:string;issuedAt:number;
 expiresAt:number;input:FullInput}
const encoder=new TextEncoder()
const decoder=new TextDecoder()
const base64=(raw:Uint8Array)=>{
 let text=''
 for(const b of raw)text+=String.fromCharCode(b)
 return btoa(text).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
const read64=(text:string)=>{
 if(!/^[A-Za-z0-9_-]+$/.test(text)||text.length>9000)throw Error('Bad ticket')
 const bytes=Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))
 if(base64(bytes)!==text)throw Error('Noncanonical ticket encoding')
 return bytes
}
async function secretKey(secret:string){
 if(secret.length<32)throw Error('Signing key unavailable')
 return crypto.subtle.importKey('raw',encoder.encode(secret),
  {name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
const signValue=(text:string)=>encoder.encode('LYNX_FULL_ADMIN_V1:'+text)
export async function issueFullAdminIntent(secret:string,ctx:Context,input:FullInput,now:number){
 const value:Ticket={v:1,sub:ctx.publicId,sid:ctx.sessionHash,
  requestId:crypto.randomUUID().replaceAll('-',''),issuedAt:now,
  expiresAt:now+180000,input}
 const payload=base64(encoder.encode(JSON.stringify(value)))
 const mac=base64(new Uint8Array(await crypto.subtle.sign('HMAC',
  await secretKey(secret),signValue(payload))))
 return payload+'.'+mac
}
export async function readFullAdminIntent(secret:string,ctx:Context,ticket:unknown,now:number):
 Promise<{input:FullInput;requestId:string}|null>{
 if(typeof ticket!=='string'||ticket.length>13000)return null
 const parts=ticket.split('.')
 if(parts.length!==2)return null
 try{
  if(!await crypto.subtle.verify('HMAC',await secretKey(secret),
    read64(parts[1]),signValue(parts[0])))return null
  const value:unknown=JSON.parse(decoder.decode(read64(parts[0])))
  if(!value||typeof value!=='object'||Array.isArray(value))return null
  const t=value as Partial<Ticket>
  if(t.v!==1||t.sub!==ctx.publicId||t.sid!==ctx.sessionHash||
    typeof t.issuedAt!=='number'||!Number.isSafeInteger(t.issuedAt)||
    t.issuedAt>now||typeof t.expiresAt!=='number'||
    t.expiresAt<=now||t.expiresAt>t.issuedAt+180000||
    !/^[0-9a-f]{32}$/i.test(t.requestId||'')||
    !t.input||typeof t.input!=='object'||Array.isArray(t.input))return null
  const input=t.input
  if(!['account.create','account.update','person.create','person.update','person.access','person.login.repair','person.insights.access'].includes(input.kind)||
   typeof input.key!=='string'||typeof input.reason!=='string'||
   !input.patch||typeof input.patch!=='object'||Array.isArray(input.patch)||
   !Object.prototype.hasOwnProperty.call(input,'expectedUpdatedAt'))return null
  return {input,requestId:t.requestId!}
 }catch{return null}
}
