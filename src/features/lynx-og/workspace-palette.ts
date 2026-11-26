/** Stage 3 visual tokens only: preserve distinct semantic and chart colors. */
import {appearancePalette,blend,contrast,type Appearance} from './theme.ts'
import {referenceVariables} from './reference-palette.ts'

type Palette=ReturnType<typeof appearancePalette>
export const STATUS_SEEDS={danger:'#b42338',success:'#17804e',warning:'#a76512',info:'#146b8e',category:'#7652a7'} as const
export type StatusKind=keyof typeof STATUS_SEEDS

function towardReadable(seed:string,backgrounds:string[],target:string,ratio=4.5){
 for(let n=0;n<=100;n++){
  const candidate=blend(seed,target,n/100)
  if(backgrounds.every(bg=>contrast(candidate,bg)>=ratio))return candidate
 }
 return target
}
export function statusPalette(p:Palette,kind:StatusKind){
 const solid=STATUS_SEEDS[kind],polarity=p.isDark?'#ffffff':'#000000'
 const wash=towardReadable(blend(p.paper,solid,p.isDark?.16:.09),[polarity],p.isDark?'#000000':'#ffffff',5)
 const text=towardReadable(solid,[p.bg,p.paper,p.paper2,p.soft,wash],polarity)
 const onSolid=contrast(solid,'#ffffff')>=contrast(solid,'#000000')?'#ffffff':'#000000'
 return {solid,wash,text,onSolid}
}

export function workspaceVariables(p:Palette):Record<string,string>{
 const vars:Record<string,string>={}
 for(const key of Object.keys(STATUS_SEEDS) as StatusKind[]){
  const s=statusPalette(p,key)
  vars['--og-'+key+'-wash']=s.wash
  vars['--og-'+key+'-text']=s.text
  vars['--og-'+key+'-solid']=s.solid
  vars['--og-'+key+'-on']=s.onSolid
 }
 return {...vars,
  '--og-chart-primary':p.accentRead,
  '--og-chart-secondary':p.isDark?'#67d4e5':'#087e94',
  '--og-chart-grid':p.line,
  '--og-chart-label':p.muted
 }
}

/** Only validated appearance colors leave the parent. No identity, token or data is included. */
export function sagiAppearanceMessage(prefs:Appearance){
 const p=appearancePalette(prefs),ref=referenceVariables(prefs)
 return {kind:'SAGI_OG_THEME',colors:{
  bg:p.bg,paper:p.paper,paper2:p.paper2,text:p.text,muted:p.muted,line:p.line,
  accent:ref['--accent'],accentRead:ref['--accent-read'],onAccent:ref['--accent-ink'],soft:p.soft
 },dark:p.isDark,quiet:prefs.motion==='quiet'}
}
