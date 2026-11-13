/**
 * One-shot secure provisioner for LYNX Slack OTP transport.
 * Never prints, uploads to GitHub, or writes secret values to disk.
 * Aborts if ANY target secret already exists to prevent credential rotation.
 * These secret bindings do NOT activate OTP; production flags stay false.
 */
import {randomBytes} from 'node:crypto'
const token=process.env.CLOUDFLARE_API_TOKEN
const account=process.env.CLOUDFLARE_ACCOUNT_ID
if(!token||!account){console.log('OTP_SECRETS=BLOCKED_MISSING_CLOUDFLARE_CREDENTIAL');process.exit(2)}
const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/'
const auth={Authorization:'Bearer '+token}
const targets=[
 {script:'lynx',name:'LYNX_OTP_HASH_SECRET'},
 {script:'lynx',name:'LYNX_OTP_DISPATCH_TOKEN'},
 {script:'chuck-automation',name:'LYNX_OTP_DISPATCH_TOKEN'}
]
async function settings(script){
 const r=await fetch(base+script+'/settings',{headers:auth,redirect:'manual',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('Preflight settings unavailable '+script+' HTTP '+r.status)
 const v=await r.json()
 if(v.success!==true||!Array.isArray(v.result?.bindings))
  throw Error('Unverified Cloudflare response for '+script)
 return v.result.bindings
}
const [lynx,chuck]=await Promise.all([settings('lynx'),settings('chuck-automation')])
const all={lynx,'chuck-automation':chuck}
for(const {script,name} of targets){
 if(all[script].some(b=>b.name===name))
  throw Error('Refusing to overwrite existing binding '+script+'/'+name)
}
const flag=(script,name)=>all[script].find(b=>b.name===name)
const safeOff=(script,name)=>{
 const b=flag(script,name)
 return !b || b.type==='plain_text'&&b.text==='false'
}
if(!safeOff('lynx','LYNX_SLACK_OTP_ENABLED')||
   !safeOff('chuck-automation','LYNX_OTP_DISPATCH_ENABLED')){
 throw Error('Refusing to change credentials when either OTP Worker is live-enabled')
}
console.log('OTP_SECRETS_PREFLIGHT=SAFE_FLAGS_OFF_AND_BINDINGS_ABSENT')
const hashSecret=randomBytes(48).toString('hex')
const dispatchSecret=randomBytes(48).toString('hex')
async function put(script,name,value){
 const r=await fetch(base+script+'/secrets',{
  method:'PUT',headers:{...auth,'Content-Type':'application/json'},
  body:JSON.stringify({name,text:value,type:'secret_text'}),
  redirect:'manual',signal:AbortSignal.timeout(20000)
 })
 if(!r.ok){console.log('OTP_SECRET_'+script+'_'+name+'_HTTP='+r.status);throw Error('Cloudflare secret write failed')}
 const result=await r.json().catch(()=>null)
 if(result?.success!==true||result?.result?.name!==name){
  throw Error('Cloudflare did not confirm secret name')
 }
 console.log('OTP_SECRET_'+script+'_'+name+'=PROVISIONED')
}
await put('lynx','LYNX_OTP_HASH_SECRET',hashSecret)
await put('lynx','LYNX_OTP_DISPATCH_TOKEN',dispatchSecret)
await put('chuck-automation','LYNX_OTP_DISPATCH_TOKEN',dispatchSecret)
for(const {script,name} of targets){
 const bs=await settings(script)
 if(!bs.some(b=>b.name===name&&b.type==='secret_text'))
  throw Error('Secret binding not visible after provisioning '+script+'/'+name)
}
console.log('OTP_SECRETS=ALL_THREE_BINDINGS_VERIFIED')
console.log('OTP_LOGIN_ACTIVATED=false')
