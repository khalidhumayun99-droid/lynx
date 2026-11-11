/**
 * Read-only release readiness check. Never prints secret values or credential hashes.
 * Uses the existing Cloudflare deployment token to inspect Worker binding METADATA.
 */
const LYNX=[
 ['CHUCK_DATA_ENGINE','service'],
 ['CHUCK_INSIGHTS_LOGIN_RATE_LIMITER','ratelimit'],
 ['CHUCK_INSIGHTS_WORKSPACE_CONFIG_JSON','secret_text'],
 ['CHUCK_INSIGHTS_SESSION_KEY','secret_text'],
 ['CHUCK_INSIGHTS_INTERNAL_TOKEN','secret_text']
]
const CHUCK=[
 ['CHUCK_DATA_DB','d1'],
 ['CHUCK_QBO_INSIGHTS_TOKEN','secret_text']
]
const entries=x=>Array.isArray(x?.bindings)?x.bindings:[]
function has(x,name,type){return entries(x).some(b=>b?.name===name&&b.type===type)}
function flag(x,name){return entries(x).some(b=>b?.name===name&&b.type==='plain_text'&&b.text==='true')}
export function evaluateSettings(lynx,chuck){
 const missing=[
  ...LYNX.filter(([name,type])=>!has(lynx,name,type)).map(([name])=>'LYNX:'+name),
  ...CHUCK.filter(([name,type])=>!has(chuck,name,type)).map(([name])=>'CHUCK:'+name)
 ]
 const flags={lynx:flag(lynx,'CHUCK_INSIGHTS_ENABLED'),chuck:flag(chuck,'CHUCK_QBO_INSIGHTS_ENABLED')}
 return {credentialsReady:missing.length===0,activated:missing.length===0&&flags.lynx&&flags.chuck,missing,flags}
}
async function run(){
 const account=process.env.CLOUDFLARE_ACCOUNT_ID,token=process.env.CLOUDFLARE_API_TOKEN
 if(!account||!token||!/^[-0-9a-f]{36}$/i.test(account))throw Error('Cloudflare account/deployment token unavailable')
 const base='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/'
 async function settings(name){
  const response=await fetch(base+name+'/settings',{
   headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)
  })
  if(!response.ok)throw Error(name+' binding inspection failed HTTP '+response.status)
  const obj=await response.json()
  if(obj?.success!==true||!obj.result)throw Error(name+' Cloudflare metadata response unavailable')
  return obj.result
 }
 const [lynx,chuck]=await Promise.all([settings('lynx'),settings('chuck-data-engine')])
 const report=evaluateSettings(lynx,chuck)
 const safe=JSON.stringify(report,null,2)
 process.stdout.write('CHUCK_INSIGHTS_READINESS_START\n'+safe+'\nCHUCK_INSIGHTS_READINESS_END\n')
 if(process.env.GITHUB_STEP_SUMMARY){
  const fs=await import('node:fs')
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
   '### CHUCK Insights activation readiness\n\n'+
   '- Private bindings complete: '+report.credentialsReady+'\n'+
   '- Feature flags enabled on both Workers: '+report.activated+'\n'+
   '- Missing bindings: '+(report.missing.length?report.missing.join(', '):'none')+'\n\n'+
   'No secret values, passwords, QBO rows or API tokens were read or printed.\n')
 }
}
if(process.argv[1]&&import.meta.url.endsWith('/'+process.argv[1].split('/').pop())){
 run().catch(e=>{process.stderr.write('Read-only readiness check failed: '+String(e.message||e)+'\n');process.exitCode=1})
}
