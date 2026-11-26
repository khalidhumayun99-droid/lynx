import {appearancePalette,blend,adjustedOgAccent,type Appearance} from './theme.ts'
export {DARK_ACCENTS} from './theme.ts'
/** Use one exact accent and contrast policy throughout OG. */
export const referenceAccent=adjustedOgAccent
export function referenceVariables(prefs:Appearance,kind:'login'|'mono'='login'):Record<string,string>{
 const p=appearancePalette(prefs),a=p.accent,readable=p.accentRead,on=p.onAccent
 const common={'--bg':p.bg,'--faint':p.faint,'--accent':a,'--accent-rgb':[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)).join(','),
  '--shadow':p.isDark?'0 18px 50px rgba(0,0,0,.17)':kind==='login'?'0 16px 48px rgba(24,35,39,.075)':'0 16px 48px rgba(24,35,39,.07)',
  '--grain-strength':String(prefs.grain/100),'--glow-opacity':String(prefs.glowOpacity/100),'--glow-size':prefs.glowSize+'px',
  '--ease':'cubic-bezier(.21,.82,.22,1)'};
 return kind==='login'?{...common,'--surface':p.paper,'--surface2':p.paper2,'--text':p.text,'--muted':p.muted,'--border':p.line,'--border2':p.line2,'--accent-read':readable,'--accent-ink':on,'--soft':p.soft}:{...common,'--paper':p.paper,'--paper2':p.paper2,'--ink':p.text,'--sub':p.muted,'--line':p.line,'--line2':p.line2,'--accent-ink':readable,'--on-accent':on,'--accent-soft':p.soft,'--accent-wash':blend(p.paper,a,p.isDark?.13:.09),'--ring':'color-mix(in srgb, '+a+' '+(p.isDark?'36':'27')+'%, transparent)','--display':'-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif'}
}
