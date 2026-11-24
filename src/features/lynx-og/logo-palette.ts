import {appearancePalette,blend,contrast,normalizeAppearance,type Appearance} from './theme.ts'

/** Match the active OG accent; preserve the neutral light/dark lettering. */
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
 // The same contrast-corrected accent used for interactive OG text.
 const chromaticFace=p.accentRead
 const chromaticShade=ensure(blend(chromaticFace,target,.18),3)
 const chromaticEdge=ensure(blend(chromaticFace,target,.10),3)
 return {neutralFace,neutralShade,neutralEdge,neutralGlow:dark?'#ffffff':'#344148',chromaticFace,chromaticShade,chromaticEdge,chromaticGlow:chromaticFace}
}
