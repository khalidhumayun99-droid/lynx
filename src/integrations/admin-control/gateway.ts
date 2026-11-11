/** LYNX-only password gateway. No operator credential or service token reaches the browser. */
type Credential={id:string;salt:string;hash:string}
type Config={operators:Credential[]}
type RateLimit={limit(arg:{key:string}):Promise<{success:boolean}>}
export interface AdminGatewayEnv {
 LYNX_ADMIN_CONTROL_ENABLED?:string
 LYNX_ADMIN_OPERATORS_JSON?:string
 LYNX_ADMIN_SESSION_SECRET?:string
 LYNX_ADMIN_INTERNAL_TOKEN?:string
 ADMIN_LOGIN_RATE_LIMITER?:RateLimit
 DOMAIN_ENGINE:Fetcher
}
const IDS=['ADMIN@CHUCK','PRANIL@CHUCK','KP@CHUCK','Bed@CHUCK','KH@CHUCK']
const COOKIE='__Host-chuck-admin',TTL=4*60*60
const encoder=new TextEncoder()
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const response=(body:unknown,status=200,extra:Record<string,string>={})=>Response.json(body,{status,headers:{...headers,...extra}})
const hex=(raw:Uint8Array)=>Array.from(raw).map(x=>x.toString(16).padStart(2,'0')).join('')
const rawHex=(s:string)=>Uint8Array.from(s.match(/.{2}/g)!.map(x=>parseInt(x,16)))
const b64=(raw:Uint8Array)=>btoa(String.fromCharCode(...raw)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const unb64=(str:string)=>Uint8Array.from(atob(str.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-str.length%4)%4)),x=>x.charCodeAt(0))
function equal(a:string,b:string){
 if(a.length!==b.length)return false
 let n=0
 for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i)
 return n===0
}
function config(env:AdminGatewayEnv):Config|null{
 try{
  const c:unknown=JSON.parse(env.LYNX_ADMIN_OPERATORS_JSON||'')
  if(!c||typeof c!=='object'||Array.isArray(c))return null
  const entries=(c as Config).operators
  if(!Array.isArray(entries)||entries.length<1||entries.length>5||
    new Set(entries.map(x=>x.id)).size!==entries.length||
    entries.some(x=>!IDS.includes(x.id)||!/^[a-f0-9]{32,64}$/i.test(x.salt)||!/^[a-f0-9]{64}$/i.test(x.hash)))return null
  return {operators:entries}
 }catch{return null}
}
export async function deriveAccessHash(password:string,salt:string):Promise<string>{
 if(!password||password.length>256||!/^[a-f0-9]{32,64}$/i.test(salt))throw Error('Invalid credential')
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:180000,salt:rawHex(salt)},key,256)
 return hex(new Uint8Array(bits))
}
async function macKey(secret:string){
 return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
async function makeCookie(operatorId:string,env:AdminGatewayEnv){
 const now=Math.floor(Date.now()/1000)
 const claim={operatorId,issued:now,exp:now+TTL,nonce:hex(crypto.getRandomValues(new Uint8Array(12)))}
 const payload=b64(encoder.encode(JSON.stringify(claim)))
 const key=await macKey(env.LYNX_ADMIN_SESSION_SECRET!)
 const sig=b64(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(payload))))
 return COOKIE+'='+payload+'.'+sig+'; Path=/; Max-Age='+TTL+'; HttpOnly; Secure; SameSite=Strict'
}
async function session(request:Request,env:AdminGatewayEnv):Promise<string|null>{
 try{
  const items=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='))
  if(items.length!==1)return null
  const parts=items[0].slice(COOKIE.length+1).split('.')
  if(parts.length!==2||parts.some(x=>!x||x.length>900||!/^[A-Za-z0-9_-]+$/.test(x)))return null
  const key=await macKey(env.LYNX_ADMIN_SESSION_SECRET!)
  if(!await crypto.subtle.verify('HMAC',key,unb64(parts[1]),encoder.encode(parts[0])))return null
  const claim=JSON.parse(new TextDecoder().decode(unb64(parts[0]))) as {operatorId?:string;issued?:number;exp?:number;nonce?:string}
  const now=Math.floor(Date.now()/1000)
  if(typeof claim.operatorId!=='string'||!config(env)?.operators.some(x=>x.id===claim.operatorId)||
    !Number.isSafeInteger(claim.exp)||!Number.isSafeInteger(claim.issued)||
    claim.exp!<=now||claim.issued!>now+60||claim.exp!-claim.issued!>TTL||
    !/^[a-f0-9]{24}$/.test(claim.nonce||''))return null
  return claim.operatorId
 }catch{return null}
}
function sameOrigin(req:Request){
 const url=new URL(req.url)
 const site=req.headers.get('Sec-Fetch-Site')
 return url.protocol==='https:'&&req.headers.get('Origin')===url.origin&&
  !['cross-site','same-site','none'].includes(site||'')
}
const paths=new Set(['/api/admin-control/login','/api/admin-control/logout',
 '/api/admin-control/session','/api/admin-control/snapshot','/api/admin-control/audit','/api/admin-control/mutate'])
function cleanInput(obj:unknown,mode:'snapshot'|'audit'|'mutate'){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))return false
 const p=obj as Record<string,unknown>
 if(mode!=='mutate')return Object.keys(p).length===0
 const keys=['action','key','patch','reason','expectedUpdatedAt']
 return Object.keys(p).every(x=>keys.includes(x))&&typeof p.action==='string'&&typeof p.reason==='string'&&
  p.reason.length<=500&&p.patch!==null&&typeof p.patch==='object'&&!Array.isArray(p.patch)
}
export async function handleAdminGateway(request:Request,env:AdminGatewayEnv):Promise<Response>{
 const path=new URL(request.url).pathname
 if(!paths.has(path)||env.LYNX_ADMIN_CONTROL_ENABLED!=='true')return response({ok:false,error:'Admin Control unavailable'},404)
 if(!config(env)||!env.LYNX_ADMIN_SESSION_SECRET||env.LYNX_ADMIN_SESSION_SECRET.length<32)
  return response({ok:false,error:'Admin Control not configured'},503)
 if(path.endsWith('/session')){
  if(request.method!=='GET')return response({ok:false},405)
  const operatorId=await session(request,env)
  return operatorId?response({ok:true,operatorId}):response({ok:false,error:'Password required'},401)
 }
 if(request.method!=='POST')return response({ok:false,error:'Method not allowed'},405)
 if(!sameOrigin(request))return response({ok:false,error:'Invalid origin'},403)
 if(path.endsWith('/login')){
  if(!env.ADMIN_LOGIN_RATE_LIMITER?.limit)return response({ok:false,error:'Login unavailable'},503)
  const ip=request.headers.get('CF-Connecting-IP')||'unidentified'
  try{
   if(!(await env.ADMIN_LOGIN_RATE_LIMITER.limit({key:'admin-control:'+ip})).success)
    return response({ok:false,error:'Too many attempts'},429)
  }catch{return response({ok:false,error:'Login unavailable'},503)}
  let password:string
  try{
   const raw=await request.text()
   if(raw.length>512)throw Error('Too long')
   const obj=JSON.parse(raw)
   if(!obj||Object.keys(obj).length!==1||typeof obj.password!=='string'||obj.password.length<1||obj.password.length>256)throw Error('Invalid')
   password=obj.password
  }catch{return response({ok:false,error:'Invalid request'},400)}
  let matched:string|null=null
  for(const entry of config(env)!.operators){
   const digest=await deriveAccessHash(password,entry.salt)
   if(equal(digest,entry.hash))matched=entry.id
  }
  if(!matched)return response({ok:false,error:'Invalid password'},401)
  return response({ok:true,operatorId:matched},200,{'Set-Cookie':await makeCookie(matched,env)})
 }
 if(path.endsWith('/logout'))return response({ok:true},200,{'Set-Cookie':COOKIE+'=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'})
 const operatorId=await session(request,env)
 if(!operatorId)return response({ok:false,error:'Password required'},401)
 if(!env.LYNX_ADMIN_INTERNAL_TOKEN||env.LYNX_ADMIN_INTERNAL_TOKEN.length<32||!env.DOMAIN_ENGINE?.fetch)
  return response({ok:false,error:'Mapping service unavailable'},503)
 const mode=path.endsWith('/snapshot')?'snapshot':path.endsWith('/audit')?'audit':'mutate'
 let input
 try{
  const raw=await request.text()
  if(raw.length>5500)throw Error('Too large')
  input=JSON.parse(raw)
  if(!cleanInput(input,mode))throw Error('Invalid input')
 }catch{return response({ok:false,error:'Invalid request'},400)}
 try{
  const backend=await env.DOMAIN_ENGINE.fetch(new Request('https://domain-engine.internal/v1/private/admin-control',{
   method:'POST',headers:{'Content-Type':'application/json','x-chuck-admin-internal':env.LYNX_ADMIN_INTERNAL_TOKEN},
   body:JSON.stringify({mode,actor:{operatorId},...input})
  }))
  const data=await backend.json()
  if(!data||typeof data!=='object'||Array.isArray(data))return response({ok:false,error:'Invalid mapping response'},503)
  const r=data as Record<string,unknown>
  if(backend.status===200&&r.ok!==true)return response({ok:false,error:'Invalid mapping response'},503)
  return response(data,[200,400,403,404,409,503].includes(backend.status)?backend.status:503)
 }catch{return response({ok:false,error:'Mapping service unavailable'},503)}
}
