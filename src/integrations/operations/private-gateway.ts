/** IP allowlisted no-login pilot. Internal service binding only. */
export interface OperationsPilotEnv {OPERATIONS_API?:Fetcher; OPS_PILOT_ENABLED?:string; OPS_PILOT_ALLOWED_IPS?:string; OPS_PILOT_SHARED_SECRET?:string; OPS_TEMP_OPEN_MODE?:string}
const sheet=/^\/api\/operations\/sheets\/[0-9a-f]{8}-[0-9a-f-]{27,}$/i;
const account=/^\/api\/operations\/accounts\/acct_[a-z0-9_]+$/i;
const reads=new Set(['/api/operations/sheets','/api/operations/accounts','/api/operations/summary']);
const denied=(error:string,status:number)=>Response.json({ok:false,error},{status,headers:{'Cache-Control':'no-store'}});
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
 if(!operationsPilotAllowed(request,env))return denied('Operations pilot unavailable on this network',403);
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
   'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  }});
 }catch{return denied('Operations backend unavailable',503)}
}
