/** IP allowlisted no-login pilot. Internal service binding only. */
export interface OperationsPilotEnv {OPERATIONS_API?:Fetcher; OPS_PILOT_ENABLED?:string; OPS_PILOT_ALLOWED_IPS?:string; OPS_PILOT_SHARED_SECRET?:string; OPS_TEMP_OPEN_MODE?:string}
const reads=new Set(['/api/operations/sheets','/api/operations/accounts','/api/operations/summary']);
const denied=(error:string,status:number)=>Response.json({ok:false,error},{status,headers:{'Cache-Control':'no-store'}});
export const isOperationsPath=(p:string)=>p==='/api/operations'||p.startsWith('/api/operations/');
export function operationsPilotAllowed(request:Request,env:OperationsPilotEnv):boolean{
 // Temporary, explicit public-review override. This exposes operational
 // account metadata to anyone who can access the site, so remove this flag
 // immediately after the review. Private backend service credentials remain
 // server-only; exact-route, same-origin write, and validation gates still apply.
 if(env.OPS_TEMP_OPEN_MODE==='true')return true;
 if(env.OPS_PILOT_ENABLED!=='true')return false;
 const ip=request.headers.get('CF-Connecting-IP');
 const allowed=(env.OPS_PILOT_ALLOWED_IPS??'').split(',').map(x=>x.trim()).filter(Boolean);
 return Boolean(ip&&allowed.includes(ip));
}
export async function handleOperationsRequest(request:Request,env:OperationsPilotEnv):Promise<Response>{
 const u=new URL(request.url),path=u.pathname;
 // Deny mutations at the server boundary, not just by hiding browser controls.
 if(request.method!=='GET')return denied('Operations Dashboard is read-only.',405);
 if(!reads.has(path))return denied('Operations endpoint not found',404);
 if(!operationsPilotAllowed(request,env))return denied('Operations pilot unavailable on this network',403);
 if(!env.OPERATIONS_API||!env.OPS_PILOT_SHARED_SECRET||env.OPS_PILOT_SHARED_SECRET.length<32)return denied('Operations backend not configured',503);
 const headers=new Headers({'X-Lynx-Ops-Internal':env.OPS_PILOT_SHARED_SECRET});
 try{
  const upstream=new Request('https://operations.internal'+path+u.search,{
   method:'GET',headers,
  });
  const response=await env.OPERATIONS_API.fetch(upstream);
  return new Response(response.body,{status:response.status,headers:{
   'Content-Type':response.headers.get('Content-Type')||'application/json',
   'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  }});
 }catch{return denied('Operations backend unavailable',503)}
}
