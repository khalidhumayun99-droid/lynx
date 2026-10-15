/**
 * CQI-07: Access login landing and signed-in session probe.
 * Exactly one new GET endpoint; no ECHO, client knowledge, cookies or PII
 * returned to browser. This endpoint is covered by the SAME Access app/AUD
 * as /preview and /submit, not a separate or wildcard public SIR app.
 */
import {verifyAccessActor} from './access-verify.ts'
import type {CqiSdrBridgeEnv} from './server-bridge.ts'

const CACHE={'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}

export async function handleSdrCqiSession(request:Request,env:CqiSdrBridgeEnv):Promise<Response>{
  if(env.CQI_SDR_ENABLED!=='true')
    return Response.json({status:'DISABLED'},{status:404,headers:CACHE})
  if(request.method!=='GET')
    return Response.json({status:'METHOD_NOT_ALLOWED'},{status:405,headers:CACHE})
  if(!env.CQI_ECHO||typeof env.CQI_INGRESS_TOKEN!=='string'||
      env.CQI_INGRESS_TOKEN.length<32||!env.CQI_ACCESS_AUD||
      !env.CQI_ACCESS_TEAM_DOMAIN)
    return Response.json({status:'UNAVAILABLE'},{status:503,headers:CACHE})

  const actor=await verifyAccessActor(request,env)
  if(!actor)
    return Response.json({status:'ACCESS_DENIED'},{status:403,headers:CACHE})

  // Browser navigation to a protected URL starts Cloudflare Access sign-in.
  // Once signed in, show a minimal static landing page (not a data API).
  const wantsHtml=(request.headers.get('accept')||'').includes('text/html')
  if(wantsHtml){
    return new Response(
      '<!doctype html><html lang="en"><meta charset="utf-8">'+
      '<meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<title>LYNX SDR Access</title>'+
      '<main><h1>Identity verified</h1><p>Return to your existing LYNX SDR tab and select Check Access. Client permissions are checked separately for each question.</p>'+
      '<p><a href="/">Return to LYNX</a></p></main></html>',
      {status:200,headers:{...CACHE,'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':"default-src 'none'; style-src 'none'; base-uri 'none'; form-action 'none'"}}
    )
  }
  return Response.json({status:'AUTHENTICATED',message:'Access identity verified. Client authorization is checked per question.'},
    {status:200,headers:CACHE})
}
