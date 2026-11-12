/**
 * One-time, OWNER-APPROVED pilot credential provisioning.
 *
 * Workspace codes are already published in frontend demo source, so they are
 * NOT secrets. Salted password hashes + random service/session tokens ARE
 * confidential and are never printed, committed or returned to the browser.
 *
 * The hardcoded codes are a visibility gate. For confidential customer
 * records use distinct non-public credentials / Cloudflare Access later.
 */
import {pbkdf2Sync,randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
const ACCOUNT='9516a6377e8b5eee2c559fff3f69dd5c'
const management='ADMIN@CHUCK'
const atls=[
 ['Karan P','KP@CHUCK'],
 ['Karan H','KH@CHUCK'],
 ['Bedavyas Goswami','BED@CHUCK']
]
const banned=/\r|\n|[^\x20-\x7e]/
function credential(password){
 if(typeof password!=='string'||password.length<8||password.length>256||banned.test(password))
  throw Error('Invalid pilot code length/format')
 const salt=randomBytes(16)
 return {salt:salt.toString('hex'),hash:pbkdf2Sync(password,salt,140000,32,'sha256').toString('hex')}
}
export function pilotConfiguration(){
 const all=[management,...atls.map(([,code])=>code)]
 if(new Set(all).size!==all.length)throw Error('Duplicate pilot code')
 const config={version:'v1',management:credential(management),
  atls:atls.map(([atl,code])=>({atl,...credential(code)}))}
 const internalToken=randomBytes(48).toString('hex')
 return {config,sessionKey:randomBytes(48).toString('hex'),internalToken}
}
const desiredNames={
 lynx:['CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON','CHUCK_INSIGHTS_SESSION_KEY','CHUCK_INSIGHTS_INTERNAL_TOKEN'],
 'chuck-data-engine':['CHUCK_QBO_INSIGHTS_TOKEN']
}
async function bindings(worker,token){
 const url='https://api.cloudflare.com/client/v4/accounts/'+ACCOUNT+'/workers/scripts/'+worker+'/settings'
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error(worker+': private binding presence lookup HTTP '+r.status)
 const body=await r.json()
 if(body.success!==true||!Array.isArray(body.result?.bindings))throw Error(worker+' binding metadata unavailable')
 return body.result.bindings
}
function upload(worker,values){
 const args=['--yes','wrangler@latest','secret','bulk','--name',worker]
 const p=spawnSync('npx',args,{input:JSON.stringify(values),encoding:'utf8',timeout:120000,
  stdio:['pipe','pipe','pipe'],env:process.env,maxBuffer:4*1024*1024})
 if(p.error||p.status!==0){
  // Never echo Wrangler stdout/stderr: credential values are forbidden in logs.
  throw Error('Cloudflare secret upload failed for '+worker+' (status '+String(p.status)+')')
 }
}
async function run(){
 if(process.env.CHUCK_INSIGHTS_PROVISION_CONFIRM!=='PROVISION_PRIVATE_MANAGEMENT')
  throw Error('Explicit pilot provisioning confirmation missing')
 if(process.env.CLOUDFLARE_ACCOUNT_ID!==ACCOUNT||!process.env.CLOUDFLARE_API_TOKEN)
  throw Error('Expected production Cloudflare account/deployment token missing')
 // Verify live canonical labels BEFORE writing any secrets.
 const publicUrl='https://lynx.injindiaops.workers.dev/api/chuck-leaderboard'
 const response=await fetch(publicUrl,{signal:AbortSignal.timeout(30000)})
 if(!response.ok)throw Error('Current live ATL labels unavailable')
 const current=await response.json()
 if(current?.schema!=='CHUCK_QBO_PUBLIC_LEADERBOARD/v1'||!Array.isArray(current.atl))
  throw Error('CHUCK published mapping unavailable')
 const names=new Set(current.atl.map(x=>String(x.name||'').toLowerCase()))
 for(const [name] of atls)if(!names.has(name.toLowerCase()))
  throw Error('Verified canonical ATL mapping not present: '+name)
 const before={}
 for(const worker of Object.keys(desiredNames)){
  before[worker]=await bindings(worker,process.env.CLOUDFLARE_API_TOKEN)
  const present=new Set(before[worker].map(x=>x.name))
  if(desiredNames[worker].some(name=>present.has(name)))
   throw Error('Refuse overwrite of existing pilot secret bindings on '+worker)
 }
 const fresh=pilotConfiguration()
 const lynx={
  CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON:JSON.stringify(fresh.config),
  CHUCK_INSIGHTS_SESSION_KEY:fresh.sessionKey,
  CHUCK_INSIGHTS_INTERNAL_TOKEN:fresh.internalToken
 }
 const chuck={CHUCK_QBO_INSIGHTS_TOKEN:fresh.internalToken}
 // Provision CHUCK first; both live feature flags remain OFF until reviewed deploys.
 upload('chuck-data-engine',chuck)
 upload('lynx',lynx)
 for(const worker of Object.keys(desiredNames)){
  const names=new Set((await bindings(worker,process.env.CLOUDFLARE_API_TOKEN)).map(x=>x.name))
  for(const expected of desiredNames[worker])if(!names.has(expected))
   throw Error('Missing secret metadata after provision: '+worker+'.'+expected)
 }
 console.log('Management pilot secrets provisioned: 4 secret bindings present; no values printed.')
 console.log('ATL canonical labels: Karan P, Karan H, Bedavyas Goswami.')
 console.log('No private Insights feature flags activated by this provisioning step.')
}
// Node executes the script when the basename matches; module imports are pure.
if(process.argv[1]&&import.meta.url.endsWith('/'+process.argv[1].split('/').pop()))
 run().catch(e=>{process.stderr.write('Pilot provisioning halted: '+String(e.message||e)+'\n');process.exitCode=1})
