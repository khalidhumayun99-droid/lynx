/** Server-only password workspace gateway. Never ship secrets or hashes to React. */
type Credential={salt:string;hash:string}
type AtlCredential=Credential&{atl:string}
type AuthTag={tag:string}
type TaggedAtl=AuthTag&{atl:string}
type AuthConfig=
 |{version:'v1';management:Credential;atls:AtlCredential[]}
 |{version:'v2';management:AuthTag;atls:TaggedAtl[]}
export type InsightsEnv={
 CHUCK_INSIGHTS_ENABLED?:string;CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON?:string
 CHUCK_INSIGHTS_SESSION_KEY?:string;CHUCK_INSIGHTS_INTERNAL_TOKEN?:string
 CHUCK_INSIGHTS_LOGIN_RATE_LIMITER?:{limit(input:{key:string}):Promise<{success:boolean}>}
 CHUCK_DATA_ENGINE?:Fetcher
}
type Scope={role:'admin'}|{role:'atl';atl:string}
type Session={scope:Scope;exp:number;issued:number;nonce:string}
const encoder=new TextEncoder(),COOKIE='__Host-chuck-insights',MAX_SECONDS=8*60*60
const response=(x:unknown,status=200,extra:Record<string,string>={})=>Response.json(x,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra
}})
const hex=(bytes:Uint8Array)=>Array.from(bytes).map(x=>x.toString(16).padStart(2,'0')).join('')
const bytes=(s:string)=>Uint8Array.from((s.match(/.{2}/g)||[]).map(x=>parseInt(x,16)))
const base64url=(raw:Uint8Array)=>btoa(String.fromCharCode(...raw)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const unbase64url=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))
const same=(a:string,b:string)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function authConfig(env:InsightsEnv):AuthConfig|null{
 try{
  const data:unknown=JSON.parse(env.CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON||'')
  if(!data||typeof data!=='object'||Array.isArray(data))return null
  const c=data as AuthConfig
  const legacy=(x:Credential)=>x&&/^[a-f0-9]{32,64}$/i.test(x.salt)&&/^[a-f0-9]{64}$/i.test(x.hash)
  const tagged=(x:AuthTag)=>x&&typeof x.tag==='string'&&/^[a-f0-9]{64}$/i.test(x.tag)
  if(c.version!=='v1'&&c.version!=='v2')return null
  if(!Array.isArray(c.atls)||c.atls.length>50||
    !(c.version==='v1'?legacy(c.management):tagged(c.management))||
    c.atls.some(a=>!(c.version==='v1'?legacy(a as AtlCredential):tagged(a as TaggedAtl))||
      typeof a.atl!=='string'||a.atl.trim().length<2||a.atl.length>90))return null
  if(new Set(c.atls.map(a=>a.atl.trim().toLowerCase())).size!==c.atls.length)return null
  return c
 }catch{return null}
}
export async function derivePasswordHash(password:string,salt:string):Promise<string>{
 if(typeof password!=='string'||password.length<1||password.length>256||!/^[a-f0-9]{32,64}$/i.test(salt))throw Error('Invalid hash arguments')
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits'])
 const hash=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:140000,hash:'SHA-256'},key,256)
 return hex(new Uint8Array(hash))
}
async function hmacKey(secret:string){
 return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
}
async function sessionCookie(scope:Scope,env:InsightsEnv){
 const now=Math.floor(Date.now()/1000)
 const claims:Session={scope,exp:now+MAX_SECONDS,issued:now,nonce:hex(crypto.getRandomValues(new Uint8Array(12)))}
 const encoded=base64url(encoder.encode(JSON.stringify(claims)))
 const key=await hmacKey(env.CHUCK_INSIGHTS_SESSION_KEY!)
 const signature=base64url(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(encoded))))
 return COOKIE+'='+encoded+'.'+signature+'; Path=/; Max-Age='+MAX_SECONDS+'; HttpOnly; Secure; SameSite=Strict'
}
async function sessionScope(request:Request,env:InsightsEnv):Promise<Scope|null>{
 try{
  const raw=request.headers.get('Cookie')||''
  const cookies=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='))
  if(cookies.length!==1)return null
  const token=cookies[0].slice(COOKIE.length+1),parts=token.split('.')
  if(parts.length!==2||parts.some(x=>x.length>1024||!/^[A-Za-z0-9_-]+$/.test(x)))return null
  const key=await hmacKey(env.CHUCK_INSIGHTS_SESSION_KEY!)
  if(!await crypto.subtle.verify('HMAC',key,unbase64url(parts[1]),encoder.encode(parts[0])))return null
  const data=JSON.parse(new TextDecoder().decode(unbase64url(parts[0]))) as Session
  const now=Math.floor(Date.now()/1000)
  if(!Number.isSafeInteger(data.exp)||!Number.isSafeInteger(data.issued)||data.exp<=now||
     data.issued>now+60||data.exp-data.issued>MAX_SECONDS||
     !/^[a-f0-9]{24}$/.test(data.nonce))return null
  if(data.scope?.role==='admin'&&Object.keys(data.scope).length===1)return {role:'admin'}
  if(data.scope?.role==='atl'&&typeof data.scope.atl==='string'&&data.scope.atl.trim().length>=2&&data.scope.atl.length<=90&&Object.keys(data.scope).length===2){
   const config=authConfig(env)
   const atlName=data.scope.atl
   const entry=config?.atls.find(a=>a.atl.toLowerCase()===atlName.toLowerCase())
   return entry?{role:'atl',atl:entry.atl}:null
  }
  return null
 }catch{return null}
}
function originAllowed(r:Request){
 const url=new URL(r.url)
 return url.protocol==='https:'&&r.headers.get('Origin')===url.origin&&
  !r.headers.get('Sec-Fetch-Site')?.match(/^(cross-site|same-site|none)$/)
}
function date(s:unknown):s is string{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false
 const d=new Date(s+'T00:00:00Z')
 return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s
}
function safeInput(x:unknown,route:'snapshot'|'record'):x is Record<string,string>{
 if(!x||typeof x!=='object'||Array.isArray(x))return false
 const o=x as Record<string,unknown>
 if(route==='record')return Object.keys(o).length===1&&typeof o.id==='string'&&o.id.length>0&&o.id.length<=120
 if(Object.keys(o).length!==3||Object.keys(o).some(k=>!['start','end','asOf'].includes(k)))return false
 if(!date(o.start)||!date(o.end)||!date(o.asOf))return false
 return o.start<=o.end&&o.end<=o.asOf&&(Date.parse(o.end)-Date.parse(o.start))/86400000<=731
}
const noCookie=COOKIE+'=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'
const VALID=new Set(['/api/chuck-insights/login','/api/chuck-insights/session','/api/chuck-insights/logout',
 '/api/chuck-insights/snapshot','/api/chuck-insights/record'])
export async function handleInsightsGateway(request:Request,env:InsightsEnv):Promise<Response>{
 const path=new URL(request.url).pathname
 if(!VALID.has(path)||env.CHUCK_INSIGHTS_ENABLED!=='true')return response({ok:false,error:'Not found'},404)
 if(!env.CHUCK_INSIGHTS_SESSION_KEY||env.CHUCK_INSIGHTS_SESSION_KEY.length<32||
    !authConfig(env))return response({ok:false,error:'Insights access unavailable'},503)
 if(path.endsWith('/session')){
  if(request.method!=='GET')return response({ok:false},405)
  const scope=await sessionScope(request,env)
  return scope?response({ok:true,role:scope.role,ownAtl:scope.role==='atl'?scope.atl:null}):response({ok:false,role:null},401)
 }
 if(request.method!=='POST')return response({ok:false,error:'Method not allowed'},405)
 if(!originAllowed(request))return response({ok:false,error:'Forbidden'},403)
 if(path.endsWith('/login')){
  if(!env.CHUCK_INSIGHTS_LOGIN_RATE_LIMITER?.limit)return response({ok:false,error:'Login unavailable'},503)
  const ip=request.headers.get('CF-Connecting-IP')||'unidentified'
  const check=await env.CHUCK_INSIGHTS_LOGIN_RATE_LIMITER.limit({key:'chuck-insights:'+ip})
  if(!check?.success)return response({ok:false,error:'Too many attempts'},429)
  let password
  try{
   const raw=await request.text()
   if(raw.length>512)throw Error('Too long')
   const obj=JSON.parse(raw)
   if(!obj||Object.keys(obj).length!==1||typeof obj.password!=='string'||obj.password.length<1||obj.password.length>256)throw Error('Invalid password')
   password=obj.password
  }catch{return response({ok:false,error:'Invalid request'},400)}
  const config=authConfig(env)!
  // Legacy PBKDF2 required FOUR 140k-iteration computations per login.
  // On the Workers 10ms CPU plan that caused uncaught worker 500 responses.
  // Never run password stretching in the HTTP request hot path.
  if(config.version!=='v2')
    return response({ok:false,error:'Server credential configuration requires migration'},503)
  // Version 2 stores only keyed HMAC tags, made offline by the provisioner.
  // The HMAC key is the server-only session secret and is never exposed.
  const key=await hmacKey(env.CHUCK_INSIGHTS_SESSION_KEY!)
  const computed=hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(password))))
  const entries:[Scope,AuthTag][]=[[{role:'admin'},config.management],
   ...config.atls.map(a=>[{role:'atl',atl:a.atl} as Scope,a] as [Scope,AuthTag])]
  let chosen:Scope|null=null
  for(const [scope,credential] of entries){
   if(same(computed,credential.tag)&&!chosen)chosen=scope
  }
  if(!chosen)return response({ok:false,error:'Invalid credentials'},401)
  return response({ok:true,role:chosen.role,ownAtl:chosen.role==='atl'?chosen.atl:null},200,
   {'Set-Cookie':await sessionCookie(chosen,env)})
 }
 if(path.endsWith('/logout'))return response({ok:true},200,{'Set-Cookie':noCookie})
 const scope=await sessionScope(request,env)
 if(!scope)return response({ok:false,error:'Login required'},401)
 if(!env.CHUCK_DATA_ENGINE?.fetch||!env.CHUCK_INSIGHTS_INTERNAL_TOKEN||env.CHUCK_INSIGHTS_INTERNAL_TOKEN.length<32)
  return response({ok:false,error:'CHUCK reader unavailable'},503)
 const route=path.endsWith('/snapshot')?'snapshot':'record'
 let input
 try{
  const raw=await request.text()
  if(raw.length>512)throw Error('Too large')
  input=JSON.parse(raw)
  if(!safeInput(input,route))throw Error('Invalid payload')
 }catch{return response({ok:false,error:'Invalid request'},400)}
 try{
  const upstream=new Request('https://chuck-data-engine.internal/v1/private/qbo-insights',{
   method:'POST',headers:{'Content-Type':'application/json','x-chuck-insights-token':env.CHUCK_INSIGHTS_INTERNAL_TOKEN},
   body:JSON.stringify({mode:route,scope,...input})})
  const r=await env.CHUCK_DATA_ENGINE.fetch(upstream)
  if(r.status!==200)return response({ok:false,error:'CHUCK reader unavailable'},503)
  const raw=await r.json() as Record<string,unknown>
  if(raw?.ok!==true||(route==='snapshot'&&(raw.schema!=='CHUCK_QBO_INSIGHTS/v1'||!Array.isArray(raw.records)||raw.records.length>15000||
    !Array.isArray(raw.people)||!Array.isArray(raw.crossClusters)))||
    (route==='record'&&(!raw.record||typeof raw.record!=='object')))return response({ok:false,error:'CHUCK response invalid'},503)
  return response(raw)
 }catch{return response({ok:false,error:'CHUCK reader unavailable'},503)}
}
