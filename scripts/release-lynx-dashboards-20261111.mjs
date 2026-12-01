/* Guarded one-time original-LYNX production release.
 * The scripts never expose credentials or private employee data and cannot
 * deploy workers other than exact Cloudflare worker "lynx".
 */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import ts from 'typescript'
const account=process.env.CLOUDFLARE_ACCOUNT_ID
const token=process.env.CLOUDFLARE_API_TOKEN
const target='lynx'
// Wrangler deliberately accepts JSONC, including comments and trailing commas.
// Use the already pinned TypeScript dependency's JSONC parser; do not strip
// comments using regex (URLs and escaped strings must be preserved).
const parsed=ts.parseConfigFileTextToJson('wrangler.jsonc',readFileSync('wrangler.jsonc','utf8'))
if(parsed.error)throw Error('Invalid Wrangler JSONC: '+ts.flattenDiagnosticMessageText(parsed.error.messageText,' '))
const config=parsed.config
const base='https://api.cloudflare.com/client/v4/accounts/'+account
const stateFile='/tmp/lynx-dashboard-release-baseline.json'
const validId=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v)
if(config.name!==target||typeof config.account_id!=='string'||!config.account_id||!config.vars)
 throw Error('LYNX exact Worker/account configuration unavailable')
const privateQboEnabled=config.vars.CHUCK_INSIGHTS_ENABLED==='true'
if(!['true','false'].includes(config.vars.CHUCK_INSIGHTS_ENABLED)||
   config.vars.LYNX_ADMIN_CONTROL_ENABLED!=='false')
 throw Error('Private QBO flag must be explicit; unrelated Admin Control stays disabled')
if(config.keep_vars!==true)throw Error('Deployment must preserve current secret bindings')

async function cf(path,method='GET',payload){
 const response=await fetch(base+path,{method,headers:{
  Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})
 },...(payload?{body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(25000)})
 let result
 if(path.includes('/content/v2')){if(!response.ok)throw Error('Cloudflare Worker live content unavailable');return response.text()}
 try{result=await response.json()}catch{throw Error('Invalid Cloudflare read response')}
 if(!response.ok||result.success!==true)throw Error('Cloudflare request failed HTTP '+response.status)
 return result.result
}
function routes(s){
 return [...new Set(s.match(/\/api\/[A-Za-z0-9_/-]+/g)||[])].sort()
}
function assertProtected(bindings,baseline){
 const now=new Set(bindings.map(x=>x.type+':'+x.name))
 const lost=baseline.filter(x=>!now.has(x))
 if(lost.length)throw Error('Existing Cloudflare resource binding removed: '+lost.length)
}
function versionOf(deployments){
 const active=deployments?.deployments?.[0]?.versions
 if(!Array.isArray(active)||active.length!==1||active[0].percentage!==100||
  !validId(active[0].version_id))throw Error('Not a single-version deployment: refusing to overwrite')
 return active[0].version_id
}
// Resource declarations are explicit; newly added private resources must
// be represented, never silently dropped from a candidate build.
function declaredResourceBindings(){
 const bindings=new Set()
 const add=value=>{if(typeof value==='string'&&value)bindings.add(value)}
 add(config.assets?.binding)
 for(const key of ['services','d1_databases','r2_buckets','kv_namespaces','vectorize','hyperdrive'])for(const row of config[key]||[])add(row.binding)
 for(const row of config.ratelimits||[])add(row.name)
 for(const row of config.durable_objects?.bindings||[])add(row.name)
 for(const row of config.queues?.producers||[])add(row.binding)
 add(config.browser?.binding);add(config.ai?.binding)
 return bindings
}
async function preflight(){
 const [settings,deployments,live]=await Promise.all([
  cf('/workers/scripts/'+target+'/settings'),
  cf('/workers/scripts/'+target+'/deployments'),
  cf('/workers/scripts/'+target+'/content/v2'),
 ])
 if(privateQboEnabled){
  // Guarded live Management Insights requires provisioned server-only secrets
  // and a Data Engine already prepared with the matching private reader.
  const ownNames=new Set((settings.bindings||[]).map(x=>x.name))
  for(const key of ['CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON','CHUCK_INSIGHTS_SESSION_KEY','CHUCK_INSIGHTS_INTERNAL_TOKEN','CHUCK_INSIGHTS_LOGIN_RATE_LIMITER','CHUCK_DATA_ENGINE']){
   if(!ownNames.has(key))throw Error('Missing live Management Insights binding: '+key)
  }
  const engine=await cf('/workers/scripts/chuck-data-engine/settings')
  const bindings=new Map((engine.bindings||[]).map(x=>[x.name,x]))
  if(!bindings.has('CHUCK_QBO_INSIGHTS_TOKEN')||!bindings.has('CHUCK_DATA_DB')||
     String(bindings.get('CHUCK_QBO_INSIGHTS_ENABLED')?.text)!=='true')
   throw Error('CHUCK live reader token, D1 or feature flag not ready')
 }
 const declared=declaredResourceBindings()
 const protectedTypes=new Set(['assets','service','r2_bucket','d1','kv_namespace','durable_object_namespace','queue','browser','ai','vectorize','hyperdrive','ratelimit'])
 const missing=(settings.bindings||[]).filter(x=>protectedTypes.has(x.type)&&!declared.has(x.name))
 if(missing.length)throw Error('Release config is missing '+missing.length+' protected binding(s)')
 const dry='/tmp/lynx-dashboard-worker'
 const builds=readdirSync(dry).filter(x=>x.endsWith('.js'))
 if(builds.length!==1)throw Error('Expected exactly one compiled Worker JavaScript')
 const built=readFileSync(join(dry,builds[0]),'utf8')
 const liveOnly=routes(live).filter(x=>!routes(built).includes(x))
 if(liveOnly.length)throw Error('New Worker would remove '+liveOnly.length+' live API routes')
 const beforeVersion=versionOf(deployments)
 const bindingNames=(settings.bindings||[]).map(x=>x.type+':'+x.name)
 writeFileSync(stateFile,JSON.stringify({beforeVersion,bindingNames,oldRoutes:routes(live),account}))
 console.log(JSON.stringify({preflight:'passed',worker:target,routeCount:routes(live).length,
  liveOnlyApiRoutes:0,preservedBindings:bindingNames.length,rollbackVersionRecorded:true}))
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function checkedPage(path){
 for(let i=0;i<10;i++){
  try{
   const res=await fetch('https://lynx.injindiaops.workers.dev'+path,{
    redirect:'manual',signal:AbortSignal.timeout(15000),
    headers:{'Cache-Control':'no-cache'}
   })
   const type=res.headers.get('content-type')||''
   if(res.status===200&&type.includes('text/html')){
    const html=await res.text()
    if(html.includes('/assets/'))return true
   }
  }catch{}
  if(i<9)await sleep(3000)
 }
 throw Error('LYNX HTML route is not responding: '+path)
}
async function smoke(){
 const old=JSON.parse(readFileSync(stateFile,'utf8'))
 const routesToCheck=['/','/SDR','/Insights','/Insights/management','/Insights/compare','/Insights/pace',
  '/Insights/clients','/Insights/sdrs','/Insights/clusters','/Insights/meetings',
  '/AdminControl','/SDRChat','/COEOps','/MarketIntelligence','/market-analytics']
 for(const path of routesToCheck)await checkedPage(path)
 const [settings,live,deployments]=await Promise.all([
  cf('/workers/scripts/'+target+'/settings'),
  cf('/workers/scripts/'+target+'/content/v2'),
  cf('/workers/scripts/'+target+'/deployments')
 ])
 assertProtected(settings.bindings||[],old.bindingNames)
 for(const p of ['/api/admin-control/login','/api/chuck-insights/session'])
  if(!routes(live).includes(p))throw Error('New private route missing from live Worker')
 const active=versionOf(deployments)
 if(active===old.beforeVersion)throw Error('New Worker version not active after deploy')
 const admin=await fetch('https://lynx.injindiaops.workers.dev/api/admin-control/session',{signal:AbortSignal.timeout(15000)})
 if(admin.status!==404)throw Error('Unrelated Admin Control unexpectedly exposed')
 const session=await fetch('https://lynx.injindiaops.workers.dev/api/chuck-insights/session',{signal:AbortSignal.timeout(15000)})
 const expected=privateQboEnabled?401:404
 if(session.status!==expected)throw Error('Unexpected unauthenticated CHUCK Insights session status: '+session.status)
 const response=await fetch('https://lynx.injindiaops.workers.dev/',{signal:AbortSignal.timeout(15000)})
 const html=await response.text()
 const refs=[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(x=>x[1])
 if(refs.length<2)throw Error('No versioned frontend assets found')
 for(const ref of refs){
  const asset=await fetch('https://lynx.injindiaops.workers.dev'+ref,{signal:AbortSignal.timeout(15000)})
  if(asset.status!==200)throw Error('Frontend asset failed: '+ref)
 }
 console.log(JSON.stringify({deployment:'verified',worker:target,checkedPages:routesToCheck.length,
  preservedBindings:old.bindingNames.length,checkedAssets:refs.length,
  privateFeatures:privateQboEnabled?'QBO_SCOPE_GATED':'OFF',previousVersion:old.beforeVersion,activeVersion:active}))
}
async function rollback(){
 const old=JSON.parse(readFileSync(stateFile,'utf8'))
 if(old.account!==account||!validId(old.beforeVersion))throw Error('Missing rollback baseline')
 await cf('/workers/scripts/'+target+'/deployments','POST',{
  strategy:'percentage',versions:[{percentage:100,version_id:old.beforeVersion}]
 })
 const active=versionOf(await cf('/workers/scripts/'+target+'/deployments'))
 if(active!==old.beforeVersion)throw Error('Rollback not confirmed on active Worker')
 console.log(JSON.stringify({rollback:'verified',worker:target,activeVersion:active}))
}
const operation=process.argv[2]
if(operation==='check-config'){
 const declared=declaredResourceBindings()
 for(const binding of ['ASSETS','injcoedb','CHUCK_OTP_DELIVERY','CHUCK_DATA_ENGINE','OPERATIONS_API','CAMPAIGN_ARCHIVE_BUCKET','LYNX_OTP_RATE_LIMITER'])
  if(!declared.has(binding))throw Error('Required LYNX resource binding missing: '+binding)
 console.log(JSON.stringify({config:'valid',worker:target,resourceBindings:declared.size,keepVars:true}))
}else{
 if(!account||account!==config.account_id||!token)throw Error('LYNX exact Worker/account credentials unavailable')
 if(operation==='preflight')await preflight()
 else if(operation==='smoke')await smoke()
 else if(operation==='rollback')await rollback()
 else throw Error('Only check-config, preflight, smoke and rollback are supported')
}
