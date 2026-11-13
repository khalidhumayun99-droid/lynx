/**
 * Zero-mutation activation preflight. Outputs ONLY binding names/presence,
 * row counts and schema column names; never tokens, member IDs or emails.
 */
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const token=process.env.CLOUDFLARE_API_TOKEN;
if(!account||!token){console.log('OTP_PREFLIGHT=NO_CLOUDFLARE_CREDENTIALS');process.exit(2)}
const auth={'Authorization':'Bearer '+token};
async function api(path,body=null){
 const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+path,{
  method:body?'POST':'GET',headers:{...auth,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
  redirect:'manual',signal:AbortSignal.timeout(16000)
 });
 if(!r.ok){console.log('OTP_CF_HTTP_'+path.split('/').filter(Boolean).slice(-1)[0]+'='+r.status);return null}
 const d=await r.json().catch(()=>null);
 return d?.success===true?d.result:null;
}
for(const [name,flags,secrets] of [
 ['lynx',['LYNX_SLACK_OTP_ENABLED'],['LYNX_OTP_HASH_SECRET','LYNX_OTP_DISPATCH_TOKEN','CHUCK_OTP_DELIVERY','LYNX_OTP_RATE_LIMITER','injcoedb']],
 ['chuck-automation',['LYNX_OTP_DISPATCH_ENABLED'],['LYNX_OTP_DISPATCH_TOKEN','SLACK_BOT_TOKEN']]
]){
 const x=await api('/workers/scripts/'+name+'/settings');
 const bs=Array.isArray(x?.bindings)?x.bindings:[];
 console.log('OTP_WORKER_'+name.replaceAll('-','_')+'_SETTINGS='+(x?'AVAILABLE':'UNAVAILABLE'));
 for(const f of flags){
  const b=bs.find(z=>z.name===f);
  console.log('OTP_'+name.replaceAll('-','_')+'_'+f+'_FLAG='+
    (b?.type==='plain_text'&&b.text==='true'?'true':
     b?.type==='plain_text'&&b.text==='false'?'false':'missing_or_non_boolean'));
 }
 for(const s of secrets){
  const b=bs.find(z=>z.name===s);
  console.log('OTP_'+name.replaceAll('-','_')+'_'+s+'_BINDING='+(b?'PRESENT':'MISSING'));
 }
}
const dbId='c1de84d1-1068-44e5-a59a-39a22cba4a84';
const tables=['lynx_otp_identities','lynx_otp_challenges','lynx_otp_sessions','sdr_reporting_mapping','org_people','qbo_records','sagi_call_logs'];
async function q(sql){
 const x=await api('/d1/database/'+dbId+'/query',{sql});
 return Array.isArray(x)&&Array.isArray(x[0]?.results)?x[0].results:null;
}
for(const name of tables){
 const rows=await q("SELECT name FROM sqlite_master WHERE type='table' AND name='"+name+"'");
 const state=rows===null?'QUERY_UNAVAILABLE':rows.length===1?'PRESENT':'MISSING';
 console.log('OTP_D1_'+name+'_TABLE='+state);
 if(state!=='PRESENT')continue;
 const cols=await q("PRAGMA table_info('"+name+"')");
 console.log('OTP_D1_'+name+'_COLUMNS='+JSON.stringify(cols?.map(z=>z.name)||[]));
 if(['lynx_otp_identities','sdr_reporting_mapping','org_people'].includes(name)){
  const count=await q('SELECT COUNT(*) AS n FROM '+name);
  console.log('OTP_D1_'+name+'_ROWS='+(count?.[0]?.n??'UNAVAILABLE'));
  if(name==='lynx_otp_identities'){
   const active=await q('SELECT role,COUNT(*) AS n FROM lynx_otp_identities WHERE active=1 GROUP BY role');
   console.log('OTP_D1_OTP_ACTIVE_ROLE_COUNTS='+JSON.stringify(active));
  }
 }
}
try{
 const r=await fetch('https://lynx.injindiaops.workers.dev/api/lynx-auth/status',
  {redirect:'manual',signal:AbortSignal.timeout(14000)});
 console.log('OTP_LIVE_STATUS_HTTP='+r.status);
 if(r.headers.get('content-type')?.includes('application/json')){
  const d=await r.json().catch(()=>null);
  console.log('OTP_LIVE_ENABLED='+(d&&typeof d.enabled==='boolean'?d.enabled:'not_published'));
 }
}catch{console.log('OTP_LIVE_STATUS_HTTP=UNREACHABLE')}
