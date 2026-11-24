import {appearancePalette,blend,contrast,ACCENTS,type Appearance} from './theme.ts'
export const DARK_ACCENTS=['#a9b7ff','#d6ace7','#89d3d5','#f0a89c','#b3d6a6'] as const
/** Same preset day/night hue variants and accent adjustment as both approved prototypes.
 * Keep Stage 1's tested contrast-safe surfaces and raw accent for the complementary logo.
 */
export function referenceAccent(prefs:Appearance){
 const dark=prefs.darkness>=50,index=ACCENTS.findIndex(a=>a[1]===prefs.accent)
 let a=dark&&index>=0?DARK_ACCENTS[index]:prefs.accent
 const bg=dark?'#111517':'#ffffff',toward=dark?'#ffffff':'#000000'
 for(let i=0;i<160&&contrast(a,bg)<4.65;i++){const next=blend(a,toward,.04);if(next===a)break;a=next}
 return a
}
export function referenceVariables(prefs:Appearance,kind:'login'|'mono'='login'):Record<string,string>{
 const p=appearancePalette(prefs),a=referenceAccent(prefs),surfaces=[p.bg,p.paper,p.paper2,p.soft]
 let readable=a
 for(let i=0;i<=100;i++){readable=blend(a,p.isDark?'#ffffff':'#000000',i/100);if(surfaces.every(s=>contrast(readable,s)>=4.5))break}
 const on=contrast(a,'#ffffff')>=contrast(a,'#000000')?'#ffffff':'#000000'
 const common={'--bg':p.bg,'--faint':p.faint,'--accent':a,'--accent-rgb':[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)).join(','),
  '--shadow':p.isDark?'0 18px 50px rgba(0,0,0,.17)':'0 16px 48px rgba(24,35,39,.075)',
  '--grain-strength':String(prefs.grain/100),'--glow-opacity':String(prefs.glowOpacity/100),'--glow-size':prefs.glowSize+'px',
  '--ease':'cubic-bezier(.21,.82,.22,1)'};
 return kind==='login'?{...common,'--surface':p.paper,'--surface2':p.paper2,'--text':p.text,'--muted':p.muted,'--border':p.line,'--border2':p.line2,'--accent-read':readable,'--accent-ink':on,'--soft':p.soft}:{...common,'--paper':p.paper,'--paper2':p.paper2,'--ink':p.text,'--sub':p.muted,'--line':p.line,'--line2':p.line2,'--accent-ink':readable,'--on-accent':on,'--accent-soft':p.soft,'--accent-wash':blend(p.paper,a,p.isDark?.13:.09),'--ring':'color-mix(in srgb, '+a+' 27%, transparent)','--display':'-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif'}
}
