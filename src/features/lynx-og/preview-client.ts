/** Preview-only transport, selected by Vite build base. Never used by legacy UI. */
import {previewApiUrl} from '../../integrations/og-preview/policy.ts'
export const isOgPreview=import.meta.env.BASE_URL==='/preview/'
export const ogStoragePrefix=isOgPreview?'lynx-og-preview':'lynx-og'
export function installPreviewTransport(){
 if(!isOgPreview)return
 const native=window.fetch.bind(window)
 window.fetch=(input:RequestInfo|URL,init?:RequestInit)=>{
  const raw=input instanceof Request?input.url:String(input)
  let target:string|null
  try{target=previewApiUrl(raw,window.location.origin)}catch{return native(input,init)}
  if(!target)return native(input,init)
  if(input instanceof Request)return native(new Request(target,input),{...init,credentials:'same-origin'})
  return native(target,{...init,credentials:'same-origin'})
 }
}
