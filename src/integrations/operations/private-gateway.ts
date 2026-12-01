/** Operations API proxy: verified LYNX roles in production, isolated IP pilot in preview. */
import {currentLynxOrgRole,type OtpEnv} from '../lynx-otp/gateway.ts'
export interface OperationsPilotEnv extends OtpEnv {OPERATIONS_API?:Fetcher; OPS_ROLE_ACCESS_ENABLED?:string; OPS_PILOT_ENABLED?:string; OPS_PILOT_ALLOWED_IPS?:string; OPS_PILOT_SHARED_SECRET?:string; OPS_TEMP_OPEN_MODE?:string}
const permittedRoles=new Set(['coe_atl','coe_tl','atl','tl'])
export const isAuthorizedOperationsRole=(role:string|null):boolean=>role!==null&&permittedRoles.has(role)
const sheet=/^\/api\/operations\/sheets\/[0-9a-f]{8}-[0-9a-f-]{27,}$/i;
const account=/^\/api\/operations\/accounts\/(?:acct_[a-z0-9_]+|client_[1-9][0-9]*)$/i;
const reads=new Set(['/api/operations/sheets','/api/operations/accounts','/api/operations/summary','/api/operations/verifications']);
const denied=(error:string,status:number)=>Response.json({ok:false,error},{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
export const isOperationsPath=(p:string)=>p==='/api/operations'||p.startsWith('/api/operations/');
export function operationsPilotAllowed(request:Request,env:OperationsPilotEnv):boolean{
 // Legacy public-open configuration is deliberately ignored.
 // Public preview override retired: only the explicitly enabled IP pilot is allowed.
 if(env.OPS_PILOT_ENABLED!=='true')return false;
 const ip=request.headers.get('CF-Connecting-IP');
 const allowed=(env.OPS_PILOT_ALLOWED_IPS??'').split(',').map(x=>x.trim()).filter(Boolean);
 return Boolean(ip&&allowed.includes(ip));
}
export async function handleOperationsRequest(request:Request,env:OperationsPilotEnv):Promise<Response>{
 const u=new URL(request.url),path=u.pathname;
 const read=request.method==='GET'&&reads.has(path);
 const write=request.method==='PATCH'&&(sheet.test(path)||account.test(path));
 if(!read&&!write)return denied('Operations endpoint not found',404);
 if(env.OPS_ROLE_ACCESS_ENABLED==='true'){
  const role=await currentLynxOrgRole(request,env)
  if(!role)return denied('LYNX login required',401)
  if(!isAuthorizedOperationsRole(role))return denied('Operations role not authorized',403)
  // Roles named for visibility only. Keep updates denied until a separately
  // approved role-and-row write policy is implemented in both Workers.
  if(write)return denied('Operations Hub is view-only',403)
 }else if(!operationsPilotAllowed(request,env))return denied('Operations pilot unavailable on this network',403);
 if(!env.OPERATIONS_API||!env.OPS_PILOT_SHARED_SECRET||env.OPS_PILOT_SHARED_SECRET.length<32)return denied('Operations backend not configured',503);
 if(write&&request.headers.get('Origin')!==u.origin)return denied('Invalid request origin',403);
 if(write&&request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return denied('Expected JSON',415);
 const headers=new Headers({'X-Lynx-Ops-Internal':env.OPS_PILOT_SHARED_SECRET});
 if(write)headers.set('Content-Type','application/json');
 try{
  // Cap request size and use a text body instead of forwarding an unbounded stream.
  const body=write?await request.text():undefined;
  if(body && body.length>12000)return denied('Request too large',413);
  const upstream=new Request('https://operations.internal'+path+u.search,{
   method:request.method,headers,body,
  });
  const response=await env.OPERATIONS_API.fetch(upstream);
  return new Response(response.body,{status:response.status,headers:{
   'Content-Type':response.headers.get('Content-Type')||'application/json',
   'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Cookie',
  }});
 }catch{return denied('Operations backend unavailable',503)}
}
