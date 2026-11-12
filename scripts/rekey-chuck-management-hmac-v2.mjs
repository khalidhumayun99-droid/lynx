/**
 * One-time upgrade of the existing live CHUCK management login from
 * expensive per-request PBKDF2 to server-keyed HMAC tags (v2).
 * No secrets, hashes, emails, client records or D1 data are printed.
 * The publicly exposed pilot codes are a visibility gate, NOT confidentiality.
 */
import {createHmac,randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
const ACCOUNT='9516a6377e8b5eee2c559fff3f69dd5c'
const MANAGEMENT='ADMIN@CHUCK'
const ATLS=[
 ['Karan P','KP@CHUCK'],
 ['Karan H','KH@CHUCK'],
 ['Bedavyas Goswami','BED@CHUCK']
]
export function fastPilotConfiguration(){
 const sessionKey=randomBytes(48).toString('hex')
 const tag=code=>createHmac('sha256',sessionKey).update(code,'utf8').digest('hex')
 const config={version:'v2',management:{tag:tag(MANAGEMENT)},
  atls:ATLS.map(([atl,code])=>({atl,tag:tag(code)}))}
 return {config,sessionKey}
}
async function workerBindings(worker,token){
 const url='https://api.cloudflare.com/client/v4/accounts/'+ACCOUNT+'/workers/scripts/'+worker+'/settings'
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error('Cannot verify '+worker+' Worker settings (HTTP '+r.status+')')
 const j=await r.json()
 if(j.success!==true||!Array.isArray(j.result?.bindings))throw Error('Unexpected Worker settings response')
 return j.result.bindings
}
function assertBindings(bindings,names,worker){
 const present=new Set(bindings.map(x=>x.name))
 for(const n of names)if(!present.has(n))throw Error('Required '+worker+' binding absent: '+n)
}
async function migrate(){
 if(process.env.CHUCK_MANAGEMENT_HMAC_MIGRATION_CONFIRM!=='REKEY_PILOT_AUTH_V2')
  throw Error('One-time migration approval missing')
 if(!process.env.CLOUDFLARE_API_TOKEN||process.env.CLOUDFLARE_ACCOUNT_ID!==ACCOUNT)
  throw Error('Cloudflare production owner/account not verified')
 const token=process.env.CLOUDFLARE_API_TOKEN
 const lynx=await workerBindings('lynx',token)
 assertBindings(lynx,[
  'CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON','CHUCK_INSIGHTS_SESSION_KEY',
  'CHUCK_INSIGHTS_INTERNAL_TOKEN','CHUCK_INSIGHTS_LOGIN_RATE_LIMITER','CHUCK_DATA_ENGINE'
 ],'lynx')
 const chuck=await workerBindings('chuck-data-engine',token)
 assertBindings(chuck,['CHUCK_QBO_INSIGHTS_TOKEN','CHUCK_DATA_DB'],'chuck-data-engine')
 // Never rotate the LYNX <-> CHUCK internal token. Existing service trust stays intact.
 const generated=fastPilotConfiguration()
 const payload={
  CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON:JSON.stringify(generated.config),
  CHUCK_INSIGHTS_SESSION_KEY:generated.sessionKey
 }
 const result=spawnSync('npx',['--yes','wrangler@latest','secret','bulk','--name','lynx'],{
  input:JSON.stringify(payload),encoding:'utf8',timeout:120000,
  stdio:['pipe','pipe','pipe'],maxBuffer:4*1024*1024,env:process.env
 })
 if(result.error||result.status!==0)throw Error('Live v2 credential provisioning failed, exit status '+result.status)
 const after=await workerBindings('lynx',token)
 assertBindings(after,[
  'CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON','CHUCK_INSIGHTS_SESSION_KEY',
  'CHUCK_INSIGHTS_INTERNAL_TOKEN','CHUCK_INSIGHTS_LOGIN_RATE_LIMITER','CHUCK_DATA_ENGINE'
 ],'lynx')
 console.log('CHUCK management v2 HMAC credential tags and session key provisioned.')
 console.log('Four role tags: Admin / Karan P / Karan H / Bedavyas Goswami.')
 console.log('Existing CHUCK service token preserved. No secrets printed or private data read.')
}
if(process.argv[1]&&import.meta.url.endsWith('/'+process.argv[1].split('/').pop()))
 migrate().catch(error=>{process.stderr.write('Migration halted: '+String(error.message||error)+'\n');process.exitCode=1})
