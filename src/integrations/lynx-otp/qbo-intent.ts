/** A short-lived, session-bound QBO admin change preview ticket. */
type Action='edit'|'archive'|'restore'
type Context={publicId:string;sessionHash:string}
type Intent={v:1;sub:string;sid:string;action:Action;id:string;version:string;
 requestId:string;issuedAt:number;expiresAt:number;digest:string}
const coder=new TextEncoder()
const decoded=new TextDecoder()
const valid=/^[A-Za-z0-9_-]+$/
const to64=(bytes:Uint8Array)=>{
 let binary=''
 for(const n of bytes)binary+=String.fromCharCode(n)
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
}
const from64=(b:string)=>{
 if(!valid.test(b)||b.length>4000)throw Error('Invalid base64')
 const binary=atob(b.replace(/-/g,'+').replace(/_/g,'/'))
 return Uint8Array.from(binary,x=>x.charCodeAt(0))
}
const canonical=(v:unknown):string=>{
 if(!v||typeof v!=='object'||Array.isArray(v))return JSON.stringify(v)
 return JSON.stringify(Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))))
}
async function key(secret:string){
 if(typeof secret!=='string'||secret.length<32)throw Error('OTP signing secret missing')
 return crypto.subtle.importKey('raw',coder.encode(secret),{name:'HMAC',hash:'SHA-256'},
  false,['sign','verify'])
}
async function digest(v:unknown){
 return to64(new Uint8Array(await crypto.subtle.digest('SHA-256',coder.encode(canonical(v)))))
}
const signatureInput=(encoded:string)=>coder.encode('LYNX_QBO_ADMIN_CHANGE_V1:'+encoded)
export async function issueQboIntent(secret:string,context:Context,action:Action,
 id:string,version:string,payload:unknown,now:number){
 const intent:Intent={v:1,sub:context.publicId,sid:context.sessionHash,action,id,version,
  issuedAt:now,expiresAt:now+3*60*1000,
  requestId:crypto.randomUUID().replaceAll('-',''),digest:await digest(payload)}
 const encoded=to64(coder.encode(JSON.stringify(intent)))
 const signature=to64(new Uint8Array(await crypto.subtle.sign(
  'HMAC',await key(secret),signatureInput(encoded))))
 return encoded+'.'+signature
}
export async function readQboIntent(secret:string,context:Context,ticket:unknown,
 action:Action,payload:unknown,now:number):Promise<Intent|null>{
 if(typeof ticket!=='string'||ticket.length>5000)return null
 const segments=ticket.split('.')
 if(segments.length!==2)return null
 try{
  const [encoded,mac]=segments
  const validMac=await crypto.subtle.verify('HMAC',await key(secret),
   from64(mac),signatureInput(encoded))
  if(!validMac)return null
  const value:unknown=JSON.parse(decoded.decode(from64(encoded)))
  if(!value||typeof value!=='object'||Array.isArray(value))return null
  const obj=value as Partial<Intent>
  if(obj.v!==1||obj.action!==action||obj.sub!==context.publicId||
   obj.sid!==context.sessionHash||typeof obj.issuedAt!=='number'||
   typeof obj.expiresAt!=='number'||typeof obj.id!=='string'||
   typeof obj.version!=='string'||typeof obj.requestId!=='string'||
   obj.issuedAt>now||obj.expiresAt<=now||obj.expiresAt>obj.issuedAt+3*60*1000||
   !/^[0-9a-f]{32}$/i.test(obj.requestId))return null
  if(obj.digest!==await digest(payload))return null
  return obj as Intent
 }catch{return null}
}
