/**
 * Isolated fictional CHUCK pilot. This Worker has only a static ASSETS binding.
 * Never forwards /api calls, reads D1, or talks to CHUCK production services.
 */
type PilotAssets={fetch(request:Request):Promise<Response>}
type PilotEnv={ASSETS:PilotAssets}
export default {
 async fetch(request:Request,env:PilotEnv):Promise<Response>{
  const path=new URL(request.url).pathname
  if(path==='/api'||path.startsWith('/api/'))return Response.json(
   {ok:false,error:'Production APIs are unavailable in this fictional preview'},
   {status:404,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
  if(request.method!=='GET'&&request.method!=='HEAD')
   return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}})
  return env.ASSETS.fetch(request)
 }
}
