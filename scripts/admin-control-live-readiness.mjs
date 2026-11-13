/**
 * Read-only production readiness: checks deployed feature flags, binding
 * presence, and an anonymous session response. Never prints secret values,
 * credentials, source bundles, account IDs or HTTP response bodies.
 */
const token=process.env.CLOUDFLARE_API_TOKEN;
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
if(!token||!account){console.log('ADMIN_PREFLIGHT=NO_CLOUDFLARE_READ_CREDENTIALS');process.exit(2)}
async function settings(script){
 const url='https://api.cloudflare.com/client/v4/accounts/'+account+
  '/workers/scripts/'+encodeURIComponent(script)+'/settings';
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token},redirect:'manual',
  signal:AbortSignal.timeout(12000)});
 if(!r.ok){console.log('CLOUDFLARE_SETTINGS_'+script.replace(/[^A-Za-z]/g,'_')+'_HTTP='+r.status);return null}
 const j=await r.json();
 return j.success===true&&Array.isArray(j.result?.bindings)?j.result.bindings:null;
}
function display(name, bindings, flags, expected){
 if(!bindings){console.log(name+'_SETTINGS=UNAVAILABLE');return false}
 const binding=n=>bindings.find(b=>b.name===n);
 let complete=true;
 for(const n of flags){
  const v=binding(n);
  const value=v?.type==='plain_text'&&typeof v.text==='string'?
   (v.text==='true'?'enabled':v.text==='false'?'disabled':'non_boolean'):'not_visible';
  console.log(name+'_FLAG_'+n+'='+value);
  if(value!=='enabled')complete=false;
 }
 for(const n of expected){
  const v=binding(n);
  const found=Boolean(v);
  console.log(name+'_BINDING_'+n+'='+(found?'present':'missing'));
  if(!found)complete=false;
 }
 return complete;
}
const [lynx,domain]=await Promise.all([
 settings('lynx'),settings('chuck-domain-engine')
]);
const readyLynx=display('LYNX',lynx,
 ['LYNX_ADMIN_CONTROL_ENABLED'],
 ['LYNX_ADMIN_OPERATORS_JSON','LYNX_ADMIN_SESSION_SECRET',
  'LYNX_ADMIN_INTERNAL_TOKEN','ADMIN_LOGIN_RATE_LIMITER','DOMAIN_ENGINE']);
const readyDomain=display('DOMAIN_ENGINE',domain,
 ['ADMIN_CONTROL_ENABLED'],
 ['ADMIN_CONTROL_INTERNAL_TOKEN','COE_DB']);
display('DOMAIN_ENGINE_WRITES',domain,['ADMIN_CONTROL_WRITES_ENABLED'],[]);
try{
 const r=await fetch('https://lynx.injindiaops.workers.dev/api/admin-control/session',{
  method:'GET',redirect:'manual',headers:{'Cache-Control':'no-cache'},
  signal:AbortSignal.timeout(15000)
 });
 const type=(r.headers.get('content-type')||'').split(';')[0].trim();
 console.log('LIVE_ADMIN_SESSION_HTTP='+r.status);
 console.log('LIVE_ADMIN_SESSION_CONTENT_TYPE='+(type==='application/json'?'json':type==='text/html'?'html':'other'));
 console.log('LIVE_ADMIN_SESSION_EXPECTED_ANON_401='+(r.status===401&&type==='application/json'));
}catch{console.log('LIVE_ADMIN_SESSION_HTTP=UNREACHABLE')}
console.log('ADMIN_PREFLIGHT_CONFIG_READY='+(readyLynx&&readyDomain?'true':'false'));
