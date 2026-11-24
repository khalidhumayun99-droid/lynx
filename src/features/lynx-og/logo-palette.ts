import {appearancePalette,blend,contrast,normalizeAppearance,type Appearance} from './theme.ts'

/** Complement in perceptual OKLCH, with chroma reduced only to fit sRGB. */
export function oklch(hex:string){
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
 const L=.2104542553*l+.793617785*m-.0040720468*s
 const a=1.9779984951*l-2.428592205*m+.4505937099*s
 const q=.0259040371*l+.7827717662*m-.808675766*s
 return {L,C:Math.hypot(a,q),h:(Math.atan2(q,a)*180/Math.PI+360)%360}
}
function fromLch(L:number,C:number,h:number){
 const radians=h*Math.PI/180
 const linear=(chroma:number)=>{
  const a=chroma*Math.cos(radians),b=chroma*Math.sin(radians)
  const l=(L+.3963377774*a+.2158037573*b)**3
  const m=(L-.1055613458*a-.0638541728*b)**3
  const s=(L-.0894841775*a-1.291485548*b)**3
  return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]
 }
 let lo=0,hi=C
 for(let i=0;i<24;i++){
  const mid=(lo+hi)/2
  if(linear(mid).every(v=>v>=0&&v<=1))lo=mid;else hi=mid
 }
 return '#'+linear(lo).map(v=>Math.max(0,Math.min(255,Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)))).toString(16).padStart(2,'0')).join('')
}
export function logoPalette(raw:Appearance){
 const prefs=normalizeAppearance(raw),p=appearancePalette(prefs),dark=p.isDark
 const backgrounds=[p.bg,p.paper,p.paper2,p.soft],target=dark?'#ffffff':'#000000'
 const ensure=(seed:string,ratio:number)=>{
  for(let i=0;i<=100;i++){
   const color=blend(seed,target,i/100)
   if(backgrounds.every(bg=>contrast(color,bg)>=ratio))return color
  }
  return target
 }
 const progress=dark?(prefs.darkness-50)/50:prefs.darkness/40
 const neutralFace=ensure(dark?blend('#dce0e2','#ffffff',progress):blend('#080b0d','#50585b',progress),4.5)
 const neutralShade=ensure(blend(neutralFace,dark?'#7d8a91':'#9ca5aa',dark?.24:.32),3)
 const neutralEdge=dark?'#ffffff':blend(neutralFace,'#ffffff',.66)
 const selected=oklch(prefs.accent),h=selected.C<.015?205:(selected.h+180)%360
 const chroma=Math.max(.12,Math.min(.23,selected.C*1.06))
 const readableHue=(start:number,ratio:number)=>{
  for(let i=0;i<=100;i++){
   const L=start+((dark?.99:.05)-start)*i/100
   const color=fromLch(L,chroma,h)
   if(backgrounds.every(bg=>contrast(color,bg)>=ratio))return color
  }
  return target
 }
 const chromaticFace=readableHue(dark?.78:.52,3)
 const chromaticShade=readableHue(dark?.65:.42,3)
 const chromaticEdge=fromLch(dark?.93:.78,chroma*.72,h)
 return {neutralFace,neutralShade,neutralEdge,neutralGlow:dark?'#ffffff':'#344148',chromaticFace,chromaticShade,chromaticEdge,chromaticGlow:chromaticFace,hue:h}
}
