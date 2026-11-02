type Env={OPS_ACCESS_TEAM_DOMAIN?:string;OPS_ACCESS_AUD?:string;OPS_ALLOWED_EMAIL_DOMAIN?:string};
const dec=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
let cache:{team:string;keys:JsonWebKey[];expires:number}|null=null;
export async function actor(req:Request,env:Env):Promise<{email:string;sub:string}|null>{
const team=env.OPS_ACCESS_TEAM_DOMAIN?.toLowerCase().replace(/^https:\/\//,"").replace(/\/$/,""),aud=env.OPS_ACCESS_AUD,domain=env.OPS_ALLOWED_EMAIL_DOMAIN?.toLowerCase();
if(!team||!/^[-a-z0-9]+\.cloudflareaccess\.com$/.test(team)||!aud||!domain)return null;
const token=req.headers.get("Cf-Access-Jwt-Assertion")||req.headers.get("cookie")?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
if(!token||token.length>16000)return null;
try{const p=token.split(".");if(p.length!==3)return null;
const h=JSON.parse(new TextDecoder().decode(dec(p[0]))) as {alg?:string;kid?:string};
const v=JSON.parse(new TextDecoder().decode(dec(p[1]))) as {iss?:string;aud?:string|string[];exp?:number;nbf?:number;email?:string;sub?:string};
const now=Math.floor(Date.now()/1000);
if(h.alg!=="RS256"||!h.kid||v.iss!=="https://"+team||typeof v.exp!=="number"||v.exp<=now||typeof v.nbf==="number"&&v.nbf>now+30||!(Array.isArray(v.aud)?v.aud:[v.aud]).includes(aud)||!v.email||!v.sub)return null;
const email=v.email.toLowerCase();
if(email.split("@").length!==2||!email.endsWith("@"+domain))return null;
if(!cache||cache.team!==team||cache.expires<Date.now()){const res=await fetch("https://"+team+"/cdn-cgi/access/certs",{signal:AbortSignal.timeout(4000)});if(!res.ok)return null;const keys=(await res.json() as {keys?:JsonWebKey[]}).keys;if(!Array.isArray(keys))return null;cache={team,keys,expires:Date.now()+300000};}
const jwk=cache.keys.find(k=>(k as JsonWebKey&{kid?:string}).kid===h.kid&&k.kty==="RSA");if(!jwk){cache=null;return null;}
const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
if(!await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,dec(p[2]) as BufferSource,new TextEncoder().encode(p[0]+"."+p[1])))return null;
return {email,sub:v.sub};}catch{return null;}
}
