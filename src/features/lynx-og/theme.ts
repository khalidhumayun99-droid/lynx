/** LYNX OG appearance tokens. No authentication or permission state. */
export type Motion = 'quiet' | 'balanced' | 'expressive'
export type Appearance = {
 darkness:number; accent:string; tint:number; grain:number;
 glow:boolean; glowOpacity:number; glowSize:number; motion:Motion
}
export const DEFAULT_APPEARANCE:Appearance={darkness:0,accent:'#4055bb',tint:13,grain:8,glow:true,glowOpacity:58,glowSize:450,motion:'expressive'}
export const ACCENTS=[
 ['Ink blue','#4055bb'],['Plum','#774b8a'],['Deep teal','#146c70'],['Terracotta','#a24d3d'],['Evergreen','#426b3d']
] as const
export const DARK_ACCENTS=['#a9b7ff','#d6ace7','#89d3d5','#f0a89c','#b3d6a6'] as const
export const LEVEL_NAMES=['Pearl','Mist','Soft slate','Stone','Graphite','Twilight','Charcoal','Deep slate','Ink','Midnight','Deep dark'] as const
const LEVELS=[
 ['#f5f6f4','#ffffff','#f8f9f7','#dfe2e1','#ecefec'],
 ['#e7e9e8','#f4f5f4','#edf0ed','#c8cdca','#d8dcd9'],
 ['#d2d6d7','#e6e9e9','#dce0e0','#aeb6b7','#c3c9c9'],
 ['#b9bfc2','#d1d6d8','#c7cdd0','#929ba0','#adb5b9'],
 ['#979fa4','#b3bbc0','#a7b0b4','#747f86','#929ba2'],
 ['#647077','#556066','#5d696e','#859096','#728087'],
 ['#535e64','#444f55','#4b565c','#707b81','#616d73'],
 ['#424b50','#363f44','#3d464b','#626c72','#525d63'],
 ['#30383d','#2a3236','#333b40','#525c63','#434e54'],
 ['#22292d','#22292d','#2b3337','#475159','#38434a'],
 ['#15191b','#202527','#252b2d','#3a4244','#30383a']
] as const
function bounded(v:unknown,min:number,max:number,fallback:number){
 return typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback
}
export function normalizeAppearance(raw:unknown):Appearance{
 const p=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{}
 const d=DEFAULT_APPEARANCE
 return {
  darkness:Math.round(bounded(p.darkness,0,100,d.darkness)/10)*10,
  accent:typeof p.accent==='string'&&/^#[0-9a-f]{6}$/i.test(p.accent)?p.accent.toLowerCase():d.accent,
  tint:bounded(p.tint,4,26,d.tint),grain:bounded(p.grain,0,24,d.grain),
  glow:typeof p.glow==='boolean'?p.glow:d.glow,
  glowOpacity:bounded(p.glowOpacity,0,100,d.glowOpacity),
  glowSize:bounded(p.glowSize,260,700,d.glowSize),
  motion:p.motion==='quiet'||p.motion==='balanced'||p.motion==='expressive'?p.motion:d.motion
 }
}
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
export function blend(a:string,b:string,t:number){
 const other=rgb(b)
 return '#'+rgb(a).map((v,i)=>Math.round(v*(1-t)+other[i]*t).toString(16).padStart(2,'0')).join('')
}
function luminance(hex:string){
 const v=rgb(hex).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 return .2126*v[0]+.7152*v[1]+.0722*v[2]
}
export function contrast(a:string,b:string){
 const x=luminance(a),y=luminance(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
function readable(seed:string,bgs:string[],toward:string,min=4.5){
 for(let i=0;i<=100;i++){
  const c=blend(seed,toward,i/100)
  if(bgs.every(bg=>contrast(c,bg)>=min))return c
 }
 return toward
}
/** Floating-point accent correction from both approved standalone OG prototypes. */
export function adjustedOgAccent(input:Appearance){
 const p=normalizeAppearance(input),dark=p.darkness>=50,index=ACCENTS.findIndex(a=>a[1]===p.accent)
 const chosen=dark&&index>=0?DARK_ACCENTS[index]:p.accent
 let a=rgb(chosen)
 const target=dark?'#111517':'#ffffff'
 const hex=(v:number[])=>'#'+v.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')
 for(let i=0;i<160&&contrast(hex(a),target)<4.65;i++)a=a.map(x=>dark?x+(255-x)*.04:x*.96)
 return hex(a)
}
/**
 * OG reference: LYNX_MONO_Stepped_Darkness.html / LYNX_OG_Magnetic_Identity_Scattered.html.
 * Keep the original tint, borders, accent and stronger text targets. The production
 * crossover guard only adjusts a surface if needed to retain a shared >=5:1
 * contrast polarity; this is intentional rather than a brightness overlay.
 */
export function appearancePalette(input:Appearance){
 const p=normalizeAppearance(input),i=p.darkness/10,dark=i>=5
 const b=LEVELS[i],strength=[1,1,1,.80,.47,.38,.60,.82,1,1,1][i]
 const polarity=dark?'#ffffff':'#000000'
 const surface=(seed:string)=>readable(seed,[polarity],dark?'#000000':'#ffffff',5)
 const bg=surface(blend(b[0],p.accent,p.tint/100*strength))
 const paper=surface(blend(b[1],p.accent,dark?.032:.020)),paper2=surface(blend(b[2],p.accent,dark?.038:.028))
 const accent=adjustedOgAccent(p)
 const soft=surface(blend(paper,accent,dark?.17:.11))
 const baseSurfaces=[bg,paper,paper2]
 const bgs=[...baseSurfaces,soft]
 const toward=dark?'#ffffff':'#080d12'
 // Match the source on the base surfaces; only strengthen when the soft
 // interaction surface requires it. Never reduce the existing AA floor.
 const strong=(seed:string,ratio:number,aim=toward)=>{
  const c=readable(seed,baseSurfaces,aim,ratio)
  return readable(c,bgs,polarity,4.5)
 }
 const text=strong(dark?'#f6f8f8':'#20282f',7)
 const muted=strong(dark?'#c3cdd1':'#4e5a64',4.7)
 const faint=strong(dark?'#abb8bf':'#626e76',4.6)
 const accentRead=strong(accent,4.6,dark?'#ffffff':'#050911')
 let onAccent=contrast(accent,'#ffffff')>=4.65?'#ffffff':'#101416'
 if(contrast(accent,onAccent)<4.5)onAccent=contrast(accent,'#ffffff')>=contrast(accent,'#000000')?'#ffffff':'#000000'
 return {bg,paper,paper2,text,muted,faint,accent,accentRead,onAccent,
  line:blend(b[3],p.accent,.055),line2:blend(b[4],p.accent,.032),
  soft,isDark:dark}
}
